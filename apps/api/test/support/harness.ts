import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import {
  type Balance,
  type CreatePaymentInput,
  type CvDetail,
  type DownloadResult,
  emptyCvData,
  type PaymentDetail,
  type RoleName,
  type Session,
} from '@europass/shared';
import request from 'supertest';
import { expect } from 'vitest';
import { AppModule } from '../../src/app.module.js';
import { PasswordService } from '../../src/auth/password.service.js';
import { configureApp } from '../../src/configure-app.js';
import { PrismaService } from '../../src/database/prisma.service.js';
import { seedReferenceData } from '../../src/database/reference-data.js';

export const PASSWORD = 'Correct-Horse-1';
export const PRICE = 20_000;

export interface Account {
  id: string;
  email: string;
  token: string;
  cookie: string;
}

/** The real application on a real database, with shortcuts for the steps most tests need. */
export class Harness {
  private passwordHash = '';

  private constructor(
    readonly app: NestExpressApplication,
    readonly prisma: PrismaService,
  ) {}

  static async start(): Promise<Harness> {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = module.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app);
    await app.listen(0);
    const harness = new Harness(app, app.get(PrismaService));
    harness.passwordHash = await app.get(PasswordService).hash(PASSWORD);
    return harness;
  }

  async stop(): Promise<void> {
    await this.app.close();
  }

  async reset(): Promise<void> {
    // TRUNCATE skips the row triggers that otherwise make financial history permanent.
    await this.prisma.$executeRaw`
      TRUNCATE roles, users, refresh_tokens, cv_templates, cvs, cv_downloads, cv_charges,
               payments, payment_allocations, pricing_settings, audit_logs, stored_files,
               rate_limits RESTART IDENTITY CASCADE`;
    await seedReferenceData(this.prisma, PRICE);
  }

  get http() {
    return request(this.app.getHttpServer());
  }

  async createAccount(role: RoleName, fullName = `${role} person`): Promise<Account> {
    const email = `${randomUUID()}@example.com`;
    const user = await this.prisma.user.create({
      data: {
        email,
        fullName,
        passwordHash: this.passwordHash,
        role: { connect: { name: role } },
      },
    });
    const { session, cookie } = await this.login(email);
    return { id: user.id, email, token: session.accessToken, cookie };
  }

  async login(email: string, password = PASSWORD): Promise<{ session: Session; cookie: string }> {
    const response = await this.http.post('/api/auth/login').send({ email, password }).expect(200);
    return { session: response.body as Session, cookie: refreshCookie(response) };
  }

  as(account: Pick<Account, 'token'>) {
    const call = (method: 'get' | 'post' | 'patch' | 'delete') => (path: string) =>
      this.http[method](`/api${path}`).set('Authorization', `Bearer ${account.token}`);
    return { get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') };
  }

  /** A CV with just enough content to be downloadable. */
  async createCv(user: Account, title = 'My CV', firstName = 'Asha'): Promise<CvDetail> {
    const { body: cv } = await this.as(user).post('/cvs').send({ title }).expect(201);
    const data = emptyCvData();
    data.personal.firstName = firstName;
    data.personal.lastName = 'Gurung';
    await this.as(user).patch(`/cvs/${cv.id}`).send({ revision: cv.revision, data }).expect(200);
    const { body } = await this.as(user).get(`/cvs/${cv.id}`).expect(200);
    return body as CvDetail;
  }

  downloadRequest(user: Account, cv: { id: string; revision: number }) {
    return this.as(user)
      .post(`/cvs/${cv.id}/download`)
      .send({ revision: cv.revision, fileSizeBytes: 12_345 });
  }

  async download(
    user: Account,
    cv: { id: string; revision: number },
  ): Promise<DownloadResult> {
    const response = await this.downloadRequest(user, cv).expect(200);
    return response.body as DownloadResult;
  }

  paymentRequest(admin: Account, userId: string, input: Partial<CreatePaymentInput>) {
    return this.as(admin)
      .post('/admin/payments')
      .send({
        userId,
        amountMinor: PRICE,
        method: 'CASH',
        receivedOn: '2026-01-15',
        idempotencyKey: randomUUID(),
        ...input,
      });
  }

  async pay(
    admin: Account,
    userId: string,
    amountMinor: number,
    input: Partial<CreatePaymentInput> = {},
  ): Promise<PaymentDetail> {
    const response = await this.paymentRequest(admin, userId, { amountMinor, ...input }).expect(201);
    return response.body as PaymentDetail;
  }

  async balance(user: Account): Promise<Balance> {
    const { body } = await this.as(user).get('/billing/me').expect(200);
    return body as Balance;
  }

  /** Recomputes every total from the allocations and checks the stored ones agree. */
  async expectLedgerConsistent(): Promise<void> {
    const [charges, payments] = await Promise.all([
      this.prisma.cvCharge.findMany({ include: { allocations: true } }),
      this.prisma.payment.findMany({ include: { allocations: true } }),
    ]);
    const sum = (rows: { amountMinor: number }[]) =>
      rows.reduce((total, row) => total + row.amountMinor, 0);
    for (const charge of charges) expect(charge.paidMinor).toBe(sum(charge.allocations));
    for (const payment of payments) expect(payment.allocatedMinor).toBe(sum(payment.allocations));
    for (const userId of new Set([...charges, ...payments].map((row) => row.userId))) {
      const owed = charges.filter((row) => row.userId === userId);
      const received = payments.filter((row) => row.userId === userId);
      const outstanding = owed.reduce((total, row) => total + row.amountMinor - row.paidMinor, 0);
      const credit = received.reduce(
        (total, row) => total + row.amountMinor - row.allocatedMinor,
        0,
      );
      // Money is never left idle while something is owed.
      expect(Math.min(outstanding, credit)).toBe(0);
      expect(outstanding - credit).toBe(sum(owed) - sum(received));
    }
  }
}

export function refreshCookie(response: request.Response): string {
  const cookies = (response.get('Set-Cookie') ?? []) as string[];
  const cookie = cookies.find((value) => value.startsWith('refresh_token='));
  if (!cookie) throw new Error('No refresh cookie in the response');
  return cookie.split(';')[0] ?? '';
}

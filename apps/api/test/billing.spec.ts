import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../src/audit-logs/audit.service.js';
import { type Account, Harness, PRICE } from './support/harness.js';

let t: Harness;
let admin: Account;
let user: Account;
beforeAll(async () => {
  t = await Harness.start();
});
afterAll(() => t.stop());
beforeEach(async () => {
  await t.reset();
  admin = await t.createAccount('ADMIN');
  user = await t.createAccount('USER');
});

const expectNothingBilled = async () => {
  expect(await t.prisma.cvCharge.count()).toBe(0);
  expect(await t.prisma.cvDownload.count()).toBe(0);
  expect((await t.balance(user)).outstandingMinor).toBe(0);
};

describe('what is charged', () => {
  it('charges only the first download of a CV', async () => {
    const cv = await t.createCv(user);
    await expectNothingBilled();

    const first = await t.download(user, cv);
    expect(first).toMatchObject({
      charged: true,
      chargeAmountMinor: PRICE,
      outstandingMinor: PRICE,
    });
    const second = await t.download(user, cv);
    expect(second).toMatchObject({
      charged: false,
      chargeAmountMinor: null,
      outstandingMinor: PRICE,
      firstDownloadedAt: first.firstDownloadedAt,
    });

    const { body: saved } = await t
      .as(user)
      .patch(`/cvs/${cv.id}`)
      .send({ revision: cv.revision, title: 'Edited' })
      .expect(200);
    expect((await t.download(user, saved)).charged).toBe(false);

    expect(await t.prisma.cvCharge.count()).toBe(1);
    const { body: history } = await t.as(user).get(`/cvs/${cv.id}/downloads`).expect(200);
    expect(history.items.map(({ charged }: { charged: boolean }) => charged)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('charges each CV separately', async () => {
    await t.download(user, await t.createCv(user, 'One'));
    await t.download(user, await t.createCv(user, 'Two'));
    expect(await t.balance(user)).toMatchObject({ chargeCount: 2, outstandingMinor: 2 * PRICE });
  });

  it('marks the CV as downloaded without counting it as an edit', async () => {
    const cv = await t.createCv(user);
    const { firstDownloadedAt } = await t.download(user, cv);
    const { body } = await t.as(user).get(`/cvs/${cv.id}`).expect(200);
    expect(body).toMatchObject({
      status: 'DOWNLOADED',
      firstDownloadedAt,
      updatedAt: cv.updatedAt,
      revision: cv.revision,
      downloadCount: 1,
    });
  });

  it('keeps the price a CV was billed at when the price changes', async () => {
    const before = await t.createCv(user, 'Before');
    await t.download(user, before);
    await t.as(admin).patch('/admin/pricing').send({ amountMinor: 35_000 }).expect(200);
    await t.download(user, before);
    await t.download(user, await t.createCv(user, 'After'));
    const charges = await t.prisma.cvCharge.findMany({ orderBy: { createdAt: 'asc' } });
    expect(charges.map(({ amountMinor }) => amountMinor)).toEqual([PRICE, 35_000]);
    expect((await t.balance(user)).outstandingMinor).toBe(PRICE + 35_000);
  });

  it('supports a price of zero', async () => {
    await t.as(admin).patch('/admin/pricing').send({ amountMinor: 0 }).expect(200);
    expect(await t.download(user, await t.createCv(user))).toMatchObject({
      charged: true,
      chargeAmountMinor: 0,
      outstandingMinor: 0,
    });
    const { body } = await t.as(user).get('/billing/me/transactions').expect(200);
    expect(body.items[0].chargeStatus).toBe('PAID');
  });
});

describe('what is never charged', () => {
  it('an incomplete CV, and it says what is missing', async () => {
    const { body: cv } = await t.as(user).post('/cvs').send({ title: 'Blank' }).expect(201);
    const { body } = await t.downloadRequest(user, cv).expect(422);
    expect(body.code).toBe('CV_INCOMPLETE');
    expect(body.details.map(({ path }: { path: string }) => path)).toEqual([
      'personal.firstName',
      'personal.lastName',
    ]);
    await expectNothingBilled();
  });

  it('a PDF made from an older revision', async () => {
    const cv = await t.createCv(user);
    const { body } = await t
      .downloadRequest(user, { id: cv.id, revision: cv.revision - 1 })
      .expect(409);
    expect(body.code).toBe('CV_REVISION_CONFLICT');
    await expectNothingBilled();
  });

  it('a PDF that came out empty', async () => {
    const cv = await t.createCv(user);
    await t
      .as(user)
      .post(`/cvs/${cv.id}/download`)
      .send({ revision: cv.revision, fileSizeBytes: 0 })
      .expect(400);
    await expectNothingBilled();
  });

  it('a download when no price is set', async () => {
    await t.prisma.pricingSetting.deleteMany();
    const { body } = await t.downloadRequest(user, await t.createCv(user)).expect(409);
    expect(body.code).toBe('PRICING_NOT_CONFIGURED');
    await expectNothingBilled();
  });

  it('a download that fails part way: the whole transaction is rolled back', async () => {
    const cv = await t.createCv(user);
    const audit = t.app.get(AuditService);
    const original = audit.record.bind(audit);
    const spy = vi.spyOn(audit, 'record').mockImplementation(async (entry, db) => {
      // The charge and the download already exist inside the transaction at this point.
      if (entry.action === 'cv.downloaded') throw new Error('database went away');
      return original(entry, db);
    });
    await t.downloadRequest(user, cv).expect(500);
    spy.mockRestore();

    await expectNothingBilled();
    const { body } = await t.as(user).get(`/cvs/${cv.id}`).expect(200);
    expect(body).toMatchObject({ status: 'DRAFT', firstDownloadedAt: null });
    expect((await t.download(user, cv)).charged).toBe(true);
  });
});

describe('simultaneous requests', () => {
  it('create exactly one charge for twenty parallel downloads of one CV', async () => {
    const cv = await t.createCv(user);
    const results = await Promise.all(Array.from({ length: 20 }, () => t.download(user, cv)));
    expect(results.filter(({ charged }) => charged)).toHaveLength(1);
    expect(await t.prisma.cvCharge.count()).toBe(1);
    expect(await t.prisma.cvDownload.count()).toBe(20);
    expect((await t.balance(user)).outstandingMinor).toBe(PRICE);
  });

  it('never lose a charge when a CV is deleted while it is being downloaded', async () => {
    for (let round = 0; round < 5; round += 1) {
      const cv = await t.createCv(user, `Race ${round}`);
      const [download, removal] = await Promise.all([
        t.downloadRequest(user, cv),
        t.as(user).delete(`/cvs/${cv.id}`),
      ]);
      const charge = await t.prisma.cvCharge.findUnique({ where: { cvId: cv.id } });
      expect(removal.status).toBe(200);
      if (download.status === 200) {
        expect(removal.body.outcome).toBe('archived');
        expect(charge).not.toBeNull();
      } else {
        expect(removal.body.outcome).toBe('deleted');
        expect(charge).toBeNull();
      }
    }
  });
});

describe('the database refuses, even without the application', () => {
  it('a second charge for the same CV', async () => {
    const cv = await t.createCv(user);
    await t.download(user, cv);
    const charge = await t.prisma.cvCharge.findUniqueOrThrow({ where: { cvId: cv.id } });
    const download = await t.prisma.cvDownload.create({
      data: {
        cvId: cv.id,
        userId: user.id,
        templateId: cv.template.id,
        cvRevision: 1,
        candidateName: 'x',
        fileSizeBytes: 1,
      },
    });
    const { id: _, ...copy } = charge;
    await expect(
      t.prisma.cvCharge.create({ data: { ...copy, downloadId: download.id } }),
    ).rejects.toThrow(/unique/i);
  });

  it('changing or deleting financial history', async () => {
    await t.download(user, await t.createCv(user));
    await t.pay(admin, user.id, 500);
    await expect(t.prisma.cvCharge.deleteMany()).rejects.toThrow(/permanent/);
    await expect(t.prisma.payment.deleteMany()).rejects.toThrow(/permanent/);
    await expect(t.prisma.paymentAllocation.deleteMany()).rejects.toThrow(/permanent/);
    await expect(t.prisma.auditLog.deleteMany()).rejects.toThrow(/permanent/);
    await expect(t.prisma.cvCharge.updateMany({ data: { amountMinor: 1 } })).rejects.toThrow(
      /permanent/,
    );
    await expect(t.prisma.payment.updateMany({ data: { amountMinor: 1 } })).rejects.toThrow(
      /permanent/,
    );
  });

  it('marking more as paid than was charged', async () => {
    await t.download(user, await t.createCv(user));
    await expect(
      t.prisma.cvCharge.updateMany({ data: { paidMinor: PRICE + 1 } }),
    ).rejects.toThrow(/cv_charges_paid_check/);
  });
});

describe('pricing', () => {
  it('keeps a history and ignores a change to the same price', async () => {
    await t
      .as(admin)
      .patch('/admin/pricing')
      .send({ amountMinor: 25_000, note: 'Dashain rate' })
      .expect(200);
    await t.as(admin).patch('/admin/pricing').send({ amountMinor: 25_000 }).expect(200);
    const { body } = await t.as(admin).get('/admin/pricing/history').expect(200);
    expect(body.map(({ amountMinor }: { amountMinor: number }) => amountMinor)).toEqual([
      25_000,
      PRICE,
    ]);
    expect(body[0]).toMatchObject({ note: 'Dashain rate', changedBy: 'ADMIN person' });
    const { body: current } = await t.as(user).get('/pricing').expect(200);
    expect(current.amountMinor).toBe(25_000);
  });

  it.each([-1, 1.5, '200', 1_000_000_001])('rejects %j', async (amountMinor) => {
    await t.as(admin).patch('/admin/pricing').send({ amountMinor }).expect(400);
  });
});

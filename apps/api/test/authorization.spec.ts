import { randomUUID } from 'node:crypto';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { CvDetail } from '@europass/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Account, Harness } from './support/harness.js';

type Method = 'get' | 'post' | 'patch' | 'delete';

const PUBLIC = new Set([
  'get /api/health',
  'post /api/auth/login',
  'post /api/auth/refresh',
  'post /api/auth/logout',
]);
const ANY_ACCOUNT = new Set([
  'post /api/auth/change-password',
  'get /api/auth/me',
  'get /api/pricing',
  'get /api/cv-templates',
  'get /api/billing/me',
  'get /api/billing/me/transactions',
  'get /api/cvs/{id}',
  'get /api/cvs/{id}/photo',
  'get /api/cvs/{id}/downloads',
]);
const isAdminRoute = (path: string) => /^\/api\/(admin|users)\b/.test(path);

let t: Harness;
let admin: Account;
let alice: Account;
let bob: Account;
let aliceCv: CvDetail;
let routes: { method: Method; path: string; key: string }[];

beforeAll(async () => {
  t = await Harness.start();
  await t.reset();
  [admin, alice, bob] = await Promise.all([
    t.createAccount('ADMIN', 'Admin'),
    t.createAccount('USER', 'Alice'),
    t.createAccount('USER', 'Bob'),
  ]);
  aliceCv = await t.createCv(alice, 'Alice CV');
  // Read from the running application, so a route added later is covered without editing this file.
  const document = SwaggerModule.createDocument(t.app, new DocumentBuilder().build());
  routes = Object.entries(document.paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => ({
      method: method as Method,
      path,
      key: `${method} ${path}`,
    })),
  );
});
afterAll(() => t.stop());

const call = (account: Account, { method, path }: { method: Method; path: string }) => {
  const client = t.as(account);
  const url = path.replace('/api', '').replace('{id}', randomUUID());
  return client[method](url).send(method === 'get' ? undefined : {});
};

describe('every route', () => {
  it('is discovered', () => {
    expect(routes.length).toBeGreaterThan(40);
  });

  it('needs a signed-in account unless it is on the public list', async () => {
    for (const route of routes) {
      const url = route.path.replace('{id}', randomUUID());
      const response = await t.http[route.method](url);
      if (PUBLIC.has(route.key)) continue;
      expect.soft(response.status, route.key).toBe(401);
    }
  });

  it('refuses users on admin routes', async () => {
    const adminRoutes = routes.filter(({ path }) => isAdminRoute(path));
    expect(adminRoutes.length).toBeGreaterThan(15);
    for (const route of adminRoutes) {
      const response = await call(alice, route);
      expect.soft(response.status, route.key).toBe(403);
    }
  });

  it('refuses administrators on routes that act on a user’s own CVs', async () => {
    const userOnly = routes.filter(
      ({ path, key }) => !isAdminRoute(path) && !PUBLIC.has(key) && !ANY_ACCOUNT.has(key),
    );
    expect(userOnly.map(({ key }) => key)).toContain('post /api/cvs/{id}/download');
    for (const route of userOnly) {
      const response = await call(admin, route);
      expect.soft(response.status, route.key).toBe(403);
    }
  });
});

describe('ownership', () => {
  it('hides a user’s CV from other users completely', async () => {
    const id = aliceCv.id;
    const asBob = t.as(bob);
    await asBob.get(`/cvs/${id}`).expect(404);
    await asBob.get(`/cvs/${id}/photo`).expect(404);
    await asBob.get(`/cvs/${id}/downloads`).expect(404);
    await asBob.patch(`/cvs/${id}`).send({ revision: 2, title: 'Stolen' }).expect(404);
    await asBob.post(`/cvs/${id}/photo`).attach('file', Buffer.from('x'), 'x.jpg').expect(404);
    await asBob.delete(`/cvs/${id}/photo`).expect(404);
    await asBob.post(`/cvs/${id}/restore`).expect(404);
    await asBob.delete(`/cvs/${id}`).expect(404);
    await t.downloadRequest(bob, aliceCv).expect(404);

    const { body } = await t.as(alice).get(`/cvs/${id}`).expect(200);
    expect(body.title).toBe('Alice CV');
    expect(await t.prisma.cvCharge.count()).toBe(0);
  });

  it('lists only your own CVs and money', async () => {
    const { body: cvs } = await t.as(bob).get('/cvs').expect(200);
    expect(cvs.total).toBe(0);
    await t.pay(admin, alice.id, 500);
    const { body: transactions } = await t.as(bob).get('/billing/me/transactions').expect(200);
    expect(transactions.total).toBe(0);
    // Asking for someone else's records changes nothing: the account comes from the session.
    const { body } = await t.as(bob).get(`/billing/me?userId=${alice.id}`).expect(200);
    expect(body.totalPaidMinor).toBe(0);
  });

  it('lets administrators read any CV but not change or download it', async () => {
    const { body } = await t.as(admin).get(`/cvs/${aliceCv.id}`).expect(200);
    expect(body.owner.fullName).toBe('Alice');
    await t.as(admin).patch(`/cvs/${aliceCv.id}`).send({ revision: 2, title: 'x' }).expect(403);
    await t.downloadRequest(admin, aliceCv).expect(403);
  });
});

describe('caching', () => {
  it('forbids every cache in between to keep an answer', async () => {
    const answers = [
      await t.as(alice).get('/billing/me').expect(200),
      await t.as(alice).get(`/cvs/${aliceCv.id}`).expect(200),
      await t.as(bob).get(`/cvs/${aliceCv.id}`).expect(404),
      await t.as(admin).get('/admin/reports/export?kind=users&from=2026-01-01&to=2026-12-31'),
    ];
    for (const answer of answers) expect(answer.get('Cache-Control')).toBe('no-store');
  });
});

describe('CORS', () => {
  it('allows only the configured web origin', async () => {
    const preflight = (origin: string) =>
      t.http
        .options('/api/cvs')
        .set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');
    const allowed = await preflight('http://localhost:5173');
    expect(allowed.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173');
    expect(allowed.get('Access-Control-Allow-Credentials')).toBe('true');
    const refused = await preflight('https://evil.example');
    expect(refused.get('Access-Control-Allow-Origin')).toBeUndefined();
  });
});

import type { UserListItem } from '@europass/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Account, Harness, PASSWORD, PRICE } from './support/harness.js';

let t: Harness;
let admin: Account;
beforeAll(async () => {
  t = await Harness.start();
});
afterAll(() => t.stop());
beforeEach(async () => {
  await t.reset();
  admin = await t.createAccount('ADMIN', 'Main Admin');
});

const newUser = {
  fullName: 'Sita Sharma',
  email: 'sita@example.com',
  phone: '+977 980-0000000',
  role: 'USER',
  password: PASSWORD,
  mustChangePassword: false,
};

describe('creating users', () => {
  it('creates an account that can sign in straight away', async () => {
    const { body } = await t.as(admin).post('/users').send(newUser).expect(201);
    expect(body).toMatchObject({ email: newUser.email, role: 'USER', isActive: true });
    expect(body).not.toHaveProperty('passwordHash');
    await t.login(newUser.email);
    const row = await t.prisma.user.findUniqueOrThrow({ where: { email: newUser.email } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row.createdById).toBe(admin.id);
  });

  it('reports a duplicate email on the email field, ignoring case', async () => {
    await t.as(admin).post('/users').send(newUser).expect(201);
    const { body } = await t
      .as(admin)
      .post('/users')
      .send({ ...newUser, email: 'SITA@example.com' })
      .expect(409);
    expect(body.details).toEqual([
      { path: 'email', message: 'Another account already uses this email' },
    ]);
  });

  it('reports every invalid field at once', async () => {
    const { body } = await t
      .as(admin)
      .post('/users')
      .send({ ...newUser, email: 'nope', fullName: '', role: 'OWNER' })
      .expect(400);
    const paths = body.details.map(({ path }: { path: string }) => path);
    expect(paths).toEqual(expect.arrayContaining(['email', 'fullName', 'role']));
  });
});

describe('listing users', () => {
  beforeEach(async () => {
    for (const [fullName, isActive] of [
      ['Asha Gurung', true],
      ['Bikash Thapa', true],
      ['Chandra_Rai', false],
    ] as const) {
      const account = await t.createAccount('USER', fullName);
      await t.prisma.user.update({ where: { id: account.id }, data: { isActive } });
    }
  });
  const names = async (query: string) => {
    const { body } = await t.as(admin).get(`/users?${query}`).expect(200);
    return { total: body.total, names: body.items.map((user: UserListItem) => user.fullName) };
  };

  it('searches by name and email, treating wildcards literally', async () => {
    expect((await names('search=gurung')).names).toEqual(['Asha Gurung']);
    expect((await names('search=_')).names).toEqual(['Chandra_Rai']);
    expect((await names('search=%25')).names).toEqual([]);
    expect((await names("search=' OR 1=1 --")).names).toEqual([]);
  });

  it('filters, sorts and pages', async () => {
    expect((await names('status=inactive')).names).toEqual(['Chandra_Rai']);
    expect((await names('role=ADMIN')).names).toEqual(['Main Admin']);
    expect(await names('sort=name&pageSize=2&page=2')).toEqual({
      total: 4,
      names: ['Chandra_Rai', 'Main Admin'],
    });
    await t.as(admin).get('/users?pageSize=1000').expect(400);
  });

  it('shows CV counts and what each person owes', async () => {
    const user = await t.createAccount('USER', 'Debtor');
    await t.download(user, await t.createCv(user));
    await t.createCv(user, 'Draft');
    const { body } = await t.as(admin).get('/users?sort=outstanding').expect(200);
    expect(body.items[0]).toMatchObject({
      fullName: 'Debtor',
      cvCount: 2,
      downloadedCvCount: 1,
      outstandingMinor: PRICE,
    });
  });
});

describe('managing users', () => {
  it('edits details and can clear the phone number', async () => {
    const { body: user } = await t.as(admin).post('/users').send(newUser).expect(201);
    const { body } = await t
      .as(admin)
      .patch(`/users/${user.id}`)
      .send({ fullName: 'Sita Adhikari', phone: '' })
      .expect(200);
    expect(body).toMatchObject({
      fullName: 'Sita Adhikari',
      phone: null,
      email: newUser.email,
    });
    await t.as(admin).patch(`/users/${user.id}`).send({}).expect(400);
  });

  it('deactivating ends access immediately and reactivating restores it', async () => {
    const user = await t.createAccount('USER');
    await t.createCv(user);
    const setActive = (isActive: boolean) =>
      t.as(admin).patch(`/users/${user.id}/status`).send({ isActive }).expect(200);

    await setActive(false);
    await t.as(user).get('/cvs').expect(401);
    await t.http.post('/api/auth/refresh').set('Cookie', user.cookie).expect(401);

    await setActive(true);
    const { session } = await t.login(user.email);
    const { body } = await t.as({ token: session.accessToken }).get('/cvs').expect(200);
    expect(body.total).toBe(1);
  });

  it('resets a password and signs the person out', async () => {
    const user = await t.createAccount('USER');
    await t
      .as(admin)
      .post(`/users/${user.id}/reset-password`)
      .send({ password: 'Temporary-Pass-9', mustChangePassword: true })
      .expect(204);
    await t.as(user).get('/cvs').expect(401);
    const { session } = await t.login(user.email, 'Temporary-Pass-9');
    expect(session.user.mustChangePassword).toBe(true);
  });

  it('never lets administrators lock themselves out', async () => {
    const asAdmin = t.as(admin);
    await asAdmin.patch(`/users/${admin.id}/status`).send({ isActive: false }).expect(409);
    await asAdmin.patch(`/users/${admin.id}`).send({ role: 'USER' }).expect(409);
  });

  it('keeps one administrator when two deactivate each other at the same time', async () => {
    const second = await t.createAccount('ADMIN', 'Second Admin');
    await Promise.all([
      t.as(admin).patch(`/users/${second.id}/status`).send({ isActive: false }),
      t.as(second).patch(`/users/${admin.id}/status`).send({ isActive: false }),
    ]);
    const active = await t.prisma.user.count({
      where: { isActive: true, role: { name: 'ADMIN' } },
    });
    expect(active).toBe(1);
  });

  it('records who did what, without secrets', async () => {
    const { body: user } = await t.as(admin).post('/users').send(newUser).expect(201);
    await t.as(admin).patch(`/users/${user.id}`).send({ role: 'ADMIN' }).expect(200);
    const { body } = await t.as(admin).get('/admin/audit-logs?search=sita').expect(200);
    expect(body.items.map(({ action }: { action: string }) => action)).toEqual([
      'user.updated',
      'user.created',
    ]);
    expect(body.items[0].actor.fullName).toBe('Main Admin');
    expect(JSON.stringify(await t.prisma.auditLog.findMany())).not.toContain(PASSWORD);
  });
});

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Account, Harness, PASSWORD, refreshCookie } from './support/harness.js';

let t: Harness;
beforeAll(async () => {
  t = await Harness.start();
});
afterAll(() => t.stop());
beforeEach(() => t.reset());

const refresh = (cookie: string) => t.http.post('/api/auth/refresh').set('Cookie', cookie);
const me = (token: string) => t.as({ token }).get('/auth/me');

describe('sign in', () => {
  it('returns an access token and an HttpOnly refresh cookie', async () => {
    const user = await t.createAccount('USER');
    const response = await t.http
      .post('/api/auth/login')
      .send({ email: `  ${user.email.toUpperCase()} `, password: PASSWORD })
      .expect(200);
    expect(response.body.user).toEqual({
      id: user.id,
      email: user.email,
      fullName: 'USER person',
      role: 'USER',
      mustChangePassword: false,
    });
    const [cookie] = response.get('Set-Cookie') ?? [];
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/api/auth');
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    await me(response.body.accessToken).expect(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const user = await t.createAccount('USER');
    const attempt = (email: string) =>
      t.http.post('/api/auth/login').send({ email, password: 'Wrong-Password-1' }).expect(401);
    const wrongPassword = await attempt(user.email);
    const unknownEmail = await attempt('nobody@example.com');
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('refuses a deactivated account only after the right password', async () => {
    const user = await t.createAccount('USER');
    await t.prisma.user.update({ where: { id: user.id }, data: { isActive: false } });
    const login = (password: string) =>
      t.http.post('/api/auth/login').send({ email: user.email, password });
    expect((await login(PASSWORD).expect(403)).body.code).toBe('ACCOUNT_INACTIVE');
    expect((await login('Wrong-Password-1').expect(401)).body.code).toBe('INVALID_CREDENTIALS');
  });

  it('limits repeated attempts per address and email without affecting others', async () => {
    const victim = await t.createAccount('USER');
    const attempt = (email: string, password: string) =>
      t.http
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.7')
        .send({ email, password });
    for (let count = 0; count < 10; count += 1) {
      await attempt(victim.email, 'Wrong-Password-1').expect(401);
    }
    expect((await attempt(victim.email, PASSWORD).expect(429)).body.code).toBe('RATE_LIMITED');
    const colleague = await t.createAccount('USER');
    await attempt(colleague.email, PASSWORD).expect(200);
    await t.http
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.8')
      .send({ email: victim.email, password: PASSWORD })
      .expect(200);
  });

  it('counts attempts across every running copy of the API', async () => {
    const victim = await t.createAccount('USER');
    const other = await Harness.start();
    try {
      const attempt = (copy: Harness, password: string) =>
        copy.http.post('/api/auth/login').send({ email: victim.email, password });
      // Creating the account signed in once already.
      for (let count = 0; count < 9; count += 1) {
        await attempt(count % 2 ? other : t, 'Wrong-Password-1').expect(401);
      }
      await attempt(t, PASSWORD).expect(429);
      const blocked = await attempt(other, PASSWORD).expect(429);
      expect(Number(blocked.get('Retry-After'))).toBeGreaterThan(0);

      // A minute later, the count starts again.
      await t.prisma.$executeRaw`UPDATE rate_limits SET resets_at = now() - interval '1 second'`;
      await attempt(other, PASSWORD).expect(200);
    } finally {
      await other.stop();
    }
  });

  it.each(['register', 'signup', 'sign-up'])('has no public /auth/%s endpoint', async (path) => {
    await t.http.post(`/api/auth/${path}`).send({}).expect(404);
  });
});

describe('access tokens', () => {
  it.each([
    ['missing', ''],
    ['malformed', 'Bearer nonsense'],
    [
      'unsigned',
      `Bearer ${Buffer.from('{"alg":"none"}').toString('base64url')}.${Buffer.from('{"sub":"x","ver":0}').toString('base64url')}.`,
    ],
  ])('rejects a %s token', async (_, header) => {
    await t.http.get('/api/auth/me').set('Authorization', header).expect(401);
  });

  it('ignores a role claimed inside a request', async () => {
    const user = await t.createAccount('USER');
    await t.as(user).get('/users?role=ADMIN').set('X-Role', 'ADMIN').expect(403);
  });

  it('applies a role change to tokens that were already issued', async () => {
    const admin = await t.createAccount('ADMIN');
    await t.as(admin).get('/users').expect(200);
    await t.prisma.user.update({
      where: { id: admin.id },
      data: { role: { connect: { name: 'USER' } } },
    });
    await t.as(admin).get('/users').expect(403);
  });
});

describe('refresh tokens', () => {
  let user: Account;
  beforeEach(async () => {
    user = await t.createAccount('USER');
  });

  it('stores only a hash', async () => {
    const [row] = await t.prisma.refreshToken.findMany({ where: { userId: user.id } });
    const token = user.cookie.replace('refresh_token=', '');
    expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.tokenHash).not.toContain(token);
  });

  it('rotates on every use', async () => {
    const first = await refresh(user.cookie).expect(200);
    const next = refreshCookie(first);
    expect(next).not.toBe(user.cookie);
    await refresh(next).expect(200);
  });

  it('tolerates two tabs refreshing at once', async () => {
    const responses = await Promise.all([refresh(user.cookie), refresh(user.cookie)]);
    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    for (const response of responses) await refresh(refreshCookie(response)).expect(200);
  });

  it('ends the whole session when an old token is replayed later', async () => {
    const current = refreshCookie(await refresh(user.cookie).expect(200));
    await t.prisma.refreshToken.updateMany({
      where: { userId: user.id, rotatedAt: { not: null } },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    await refresh(user.cookie).expect(401);
    await refresh(current).expect(401);
    const log = await t.prisma.auditLog.findFirst({ where: { action: 'auth.token_reuse' } });
    expect(log?.actorId).toBe(user.id);
  });

  it('rejects missing, unknown and expired tokens', async () => {
    await t.http.post('/api/auth/refresh').expect(401);
    await refresh('refresh_token=unknown').expect(401);
    await t.prisma.refreshToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await refresh(user.cookie).expect(401);
  });

  it('is refused from another site', async () => {
    await refresh(user.cookie).set('Origin', 'https://evil.example').expect(403);
    await refresh(user.cookie).set('Origin', 'http://localhost:5173').expect(200);
  });

  it('stops working after signing out, but other devices stay signed in', async () => {
    const { cookie: otherDevice } = await t.login(user.email);
    const response = await t.http
      .post('/api/auth/logout')
      .set('Cookie', user.cookie)
      .expect(204);
    expect(response.get('Set-Cookie')?.[0]).toMatch(/refresh_token=;.*Expires=Thu, 01 Jan 1970/);
    await refresh(user.cookie).expect(401);
    await refresh(otherDevice).expect(200);
  });
});

describe('changing a password', () => {
  const change = (account: Pick<Account, 'token'>, currentPassword: string, newPassword: string) =>
    t.as(account).post('/auth/change-password').send({ currentPassword, newPassword });

  it('replaces the password and ends every other session', async () => {
    const user = await t.createAccount('USER');
    const other = await t.login(user.email);
    const response = await change(user, PASSWORD, 'Brand-New-Pass-2').expect(200);

    await me(user.token).expect(401);
    await me(other.session.accessToken).expect(401);
    await refresh(other.cookie).expect(401);
    await me(response.body.accessToken).expect(200);
    await refresh(refreshCookie(response)).expect(200);
    await t.http.post('/api/auth/login').send({ email: user.email, password: PASSWORD }).expect(401);
    await t.login(user.email, 'Brand-New-Pass-2');
  });

  it('checks the current password and the password rules', async () => {
    const user = await t.createAccount('USER');
    const wrong = await change(user, 'Not-My-Password-1', 'Brand-New-Pass-2').expect(400);
    expect(wrong.body.details[0].path).toBe('currentPassword');
    const weak = await change(user, PASSWORD, 'short').expect(400);
    expect(weak.body.details[0].path).toBe('newPassword');
    await change(user, PASSWORD, PASSWORD).expect(400);
  });

  it('is the only thing a temporary password allows', async () => {
    const admin = await t.createAccount('ADMIN');
    const email = 'new.person@example.com';
    await t
      .as(admin)
      .post('/users')
      .send({
        fullName: 'New Person',
        email,
        role: 'USER',
        password: PASSWORD,
        mustChangePassword: true,
      })
      .expect(201);
    const { session } = await t.login(email);
    expect(session.user.mustChangePassword).toBe(true);
    const token = { token: session.accessToken };
    expect((await t.as(token).get('/cvs').expect(403)).body.code).toBe('PASSWORD_CHANGE_REQUIRED');
    await t.as(token).get('/auth/me').expect(200);
    const { body } = await change(token, PASSWORD, 'Brand-New-Pass-2').expect(200);
    expect(body.user.mustChangePassword).toBe(false);
    await t.as({ token: body.accessToken }).get('/cvs').expect(200);
  });
});

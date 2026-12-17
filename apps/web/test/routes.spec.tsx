import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { safeRedirect } from '@/features/auth/guards';
import {
  ADMIN,
  apiError,
  page,
  server,
  session,
  signedIn,
  signedOut,
  url,
  USER,
  userBilling,
} from './support/api';
import { renderApp } from './support/render';

const userHome = [
  http.get(url('/billing/me'), () => HttpResponse.json(userBilling())),
  http.get(url('/cvs'), () => HttpResponse.json(page([]))),
];

describe('someone who is not signed in', () => {
  it.each(['/', '/dashboard', '/cvs', '/billing', '/admin', '/admin/users', '/admin/payments'])(
    'is sent from %s to the sign-in page',
    async (path) => {
      server.use(signedOut());
      const app = renderApp(path);
      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
      expect(app.path()).toBe('/login');
      expect(app.router.state.location.search).toEqual({ redirect: path });
    },
  );

  it('finds no way to register', async () => {
    server.use(signedOut());
    renderApp('/login');
    await screen.findByRole('heading', { name: 'Sign in' });
    expect(screen.queryByRole('link', { name: /register|sign up|create/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /register|sign up|create/i })).toBeNull();
  });

  it('gets no page at a registration address', async () => {
    server.use(signedOut());
    renderApp('/register');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();
  });

  it('is told when the server cannot be reached, rather than being signed out', async () => {
    server.use(http.post(url('/auth/refresh'), () => HttpResponse.error()));
    renderApp('/dashboard');
    expect(await screen.findByRole('heading', { name: 'This page did not load' })).toBeVisible();
    expect(screen.getByText(/Cannot reach the server/)).toBeVisible();
  });
});

describe('roles', () => {
  it.each(['/admin', '/admin/users', '/admin/pricing', '/admin/reports'])(
    'keeps a user out of %s',
    async (path) => {
      server.use(signedIn(USER), ...userHome);
      const app = renderApp(path);
      expect(await screen.findByRole('heading', { name: 'Hello, Asha Gurung' })).toBeVisible();
      expect(app.path()).toBe('/dashboard');
      expect(screen.queryByRole('link', { name: 'Pricing' })).toBeNull();
    },
  );

  it('sends an administrator from a user page to the admin area', async () => {
    server.use(
      signedIn(ADMIN),
      http.get(url('/admin/reports/overview'), () => apiError(500, 'INTERNAL', 'Not in this test')),
      http.get(url('/admin/audit-logs'), () => HttpResponse.json(page([]))),
    );
    const app = renderApp('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
    expect(app.path()).toBe('/admin');
  });
});

describe('signing in', () => {
  it('checks the fields before asking the server', async () => {
    server.use(signedOut());
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Email'), 'not-an-address');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter a valid email address')).toBeVisible();
    expect(screen.getByText('Enter your password')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  it('explains a wrong password and clears it', async () => {
    server.use(
      signedOut(),
      http.post(url('/auth/login'), () =>
        apiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect'),
      ),
    );
    renderApp('/login');
    await userEvent.type(await screen.findByLabelText('Email'), USER.email);
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('continues to the page that was asked for', async () => {
    server.use(
      signedOut(),
      http.post(url('/auth/login'), () => HttpResponse.json(session(USER))),
      ...userHome,
    );
    const app = renderApp('/cvs?view=archived');
    await userEvent.type(await screen.findByLabelText('Email'), USER.email);
    await userEvent.type(screen.getByLabelText('Password'), 'Correct-horse-1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'My CVs' })).toBeVisible();
    expect(app.router.state.location.href).toBe('/cvs?view=archived');
  });

  it('asks for a new password first when the current one is temporary', async () => {
    const temporary = { ...USER, mustChangePassword: true };
    let changed: unknown;
    server.use(
      signedIn(temporary),
      http.post(url('/auth/change-password'), async ({ request }) => {
        changed = await request.json();
        return HttpResponse.json(session(USER));
      }),
      ...userHome,
    );
    const app = renderApp('/cvs');
    await userEvent.type(await screen.findByLabelText('Temporary password'), 'Temporary-1x');
    expect(app.path()).toBe('/new-password');
    await userEvent.type(screen.getByLabelText('New password'), 'My-own-secret-1');
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'something else');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('The two passwords do not match')).toBeVisible();
    expect(changed).toBeUndefined();

    await userEvent.clear(screen.getByLabelText('Repeat the new password'));
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'My-own-secret-1');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { name: 'Hello, Asha Gurung' })).toBeVisible();
    expect(changed).toEqual({ currentPassword: 'Temporary-1x', newPassword: 'My-own-secret-1' });
  });
});

describe('the session', () => {
  it('is renewed once when several requests find it expired', async () => {
    let renewals = 0;
    server.use(
      http.post(url('/auth/refresh'), () => {
        renewals += 1;
        return HttpResponse.json({ ...session(USER), accessToken: `token-${renewals}` });
      }),
      http.get(url('/billing/me'), ({ request }) =>
        request.headers.get('authorization') === 'Bearer token-1'
          ? apiError(401, 'UNAUTHENTICATED', 'Expired')
          : HttpResponse.json(userBilling()),
      ),
      http.get(url('/cvs'), ({ request }) =>
        request.headers.get('authorization') === 'Bearer token-1'
          ? apiError(401, 'UNAUTHENTICATED', 'Expired')
          : HttpResponse.json(page([])),
      ),
    );
    renderApp('/dashboard');
    expect(await screen.findByText('You have no CVs yet')).toBeVisible();
    expect(await screen.findByText('NPR 2,000.00')).toBeVisible();
    expect(renewals).toBe(2);
  });

  it('ends on this screen when the server has ended it', async () => {
    let isFirst = true;
    server.use(
      http.post(url('/auth/refresh'), () => {
        if (!isFirst) return apiError(401, 'UNAUTHENTICATED', 'Session ended');
        isFirst = false;
        return HttpResponse.json(session(USER));
      }),
      http.get(url('/billing/me'), () => apiError(401, 'UNAUTHENTICATED', 'Expired')),
      http.get(url('/cvs'), () => apiError(401, 'UNAUTHENTICATED', 'Expired')),
    );
    const app = renderApp('/dashboard');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeVisible();
    await waitFor(() => expect(app.path()).toBe('/login'));
  });
});

describe('safeRedirect', () => {
  it('only accepts paths inside the app', () => {
    expect(safeRedirect('/cvs?view=archived')).toBe('/cvs?view=archived');
    for (const target of ['https://evil.example', '//evil.example', '/\\evil.example', 'cvs', '']) {
      expect(safeRedirect(target)).toBeUndefined();
    }
  });
});

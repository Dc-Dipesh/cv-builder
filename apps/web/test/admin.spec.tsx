import type { CreatePaymentInput } from '@europass/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { RecordPaymentDialog } from '@/features/payments/record-payment-dialog';
import {
  ADMIN,
  CHARGE_IDS,
  managedUser,
  page,
  server,
  signedIn,
  url,
  USER,
  userBilling,
} from './support/api';
import { renderApp, renderWithQueries } from './support/render';

const choose = async (label: string, option: string) => {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('creating a user', () => {
  it('validates, then shows the password once', async () => {
    let created: Record<string, unknown> | undefined;
    server.use(
      signedIn(ADMIN),
      http.get(url('/users'), () =>
        HttpResponse.json(page([{ ...managedUser(), cvCount: 2, downloadedCvCount: 1, outstandingMinor: 100_000 }])),
      ),
      http.post(url('/users'), async ({ request }) => {
        created = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(managedUser({ email: 'new@example.com', fullName: 'New Person' }), {
          status: 201,
        });
      }),
    );
    renderApp('/admin/users');
    const row = (await screen.findByRole('link', { name: 'Asha Gurung' })).closest('tr');
    expect(within(row as HTMLElement).getByText('NPR 1,000.00')).toHaveClass('text-owed');

    await userEvent.click(screen.getByRole('button', { name: 'New user' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Create user' }));
    expect(await screen.findByText('Enter the full name')).toBeVisible();
    expect(screen.getByText('Use at least 10 characters')).toBeVisible();
    expect(created).toBeUndefined();

    await userEvent.type(screen.getByLabelText('Full name'), 'New Person');
    await userEvent.type(screen.getByLabelText('Email'), 'New@Example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Generate a password' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText('New Person can now sign in')).toBeVisible();
    expect(created).toMatchObject({
      email: 'new@example.com',
      role: 'USER',
      mustChangePassword: true,
    });
    expect(screen.getByText(String(created?.password))).toBeVisible();
  });

  it('puts the server’s complaint next to the field it is about', async () => {
    server.use(
      signedIn(ADMIN),
      http.get(url('/users'), () => HttpResponse.json(page([]))),
      http.post(url('/users'), () =>
        HttpResponse.json(
          {
            statusCode: 409,
            code: 'CONFLICT',
            message: 'Another account uses this email',
            details: [{ path: 'email', message: 'Another account uses this email' }],
          },
          { status: 409 },
        ),
      ),
    );
    renderApp('/admin/users');
    await userEvent.click(await screen.findByRole('button', { name: 'New user' }));
    await userEvent.type(await screen.findByLabelText('Full name'), 'Asha Gurung');
    await userEvent.type(screen.getByLabelText('Email'), USER.email);
    await userEvent.click(screen.getByRole('button', { name: 'Generate a password' }));
    await userEvent.click(screen.getByRole('button', { name: 'Create user' }));
    expect(await screen.findByText('Another account uses this email')).toBeVisible();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('recording a payment', () => {
  function open() {
    const sent: CreatePaymentInput[] = [];
    const onOpenChange = vi.fn();
    server.use(
      http.get(url(`/admin/billing/users/${USER.id}`), () => HttpResponse.json(userBilling())),
      http.post(url('/admin/payments'), async ({ request }) => {
        const body = (await request.json()) as CreatePaymentInput;
        sent.push(body);
        return HttpResponse.json({ ...body, user: { fullName: USER.fullName } }, { status: 201 });
      }),
    );
    renderWithQueries(<RecordPaymentDialog open userId={USER.id} onOpenChange={onOpenChange} />);
    return { sent, onOpenChange };
  }

  it('needs an amount and a method', async () => {
    const { sent } = open();
    await userEvent.type(await screen.findByLabelText('Amount (NPR)'), '12.345');
    await userEvent.click(screen.getByRole('button', { name: 'Record payment' }));
    expect(await screen.findByText('Enter an amount such as 1,250 or 1250.50')).toBeVisible();
    expect(screen.getByText('Choose how it was paid')).toBeVisible();
    expect(sent).toHaveLength(0);
  });

  it('shows where the money goes before it is recorded', async () => {
    const { sent, onOpenChange } = open();
    await userEvent.type(await screen.findByLabelText('Amount (NPR)'), '1,500');
    const [first, second] = screen.getAllByRole('listitem');
    expect(within(first as HTMLElement).getByText('NPR 1,000.00')).toBeVisible();
    expect(within(second as HTMLElement).getByText('NPR 500.00')).toBeVisible();
    expect(screen.getByText('They will still owe NPR 500.00.')).toBeVisible();

    await choose('Method', 'eSewa');
    await userEvent.click(screen.getByRole('button', { name: 'Record payment' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ userId: USER.id, amountMinor: 150_000, method: 'ESEWA' });
    expect(sent[0]?.allocations).toBeUndefined();
    expect(sent[0]?.idempotencyKey).toMatch(/^[\da-f-]{36}$/);
  });

  it('warns that an overpayment becomes credit', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Use the full balance' }));
    expect(screen.getByLabelText('Amount (NPR)')).toHaveValue('2000.00');
    await userEvent.clear(screen.getByLabelText('Amount (NPR)'));
    await userEvent.type(screen.getByLabelText('Amount (NPR)'), '2500');
    expect(screen.getByText(/NPR 500\.00 is more than they owe\. It stays as credit/)).toBeVisible();
  });

  it('lets the administrator choose the charges', async () => {
    const { sent } = open();
    await userEvent.type(await screen.findByLabelText('Amount (NPR)'), '600');
    await choose('Method', 'Cash');
    await userEvent.click(screen.getByRole('switch', { name: 'Choose amounts myself' }));
    const second = screen.getByLabelText('Amount for Second CV');
    await userEvent.type(second, '700');
    expect(screen.getByText('The amounts below add up to more than the payment')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Record payment' })).toBeDisabled();
    await userEvent.clear(second);
    await userEvent.type(second, '600');
    await userEvent.click(screen.getByRole('button', { name: 'Record payment' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.allocations).toEqual([{ chargeId: CHARGE_IDS[1], amountMinor: 60_000 }]);
  });
});

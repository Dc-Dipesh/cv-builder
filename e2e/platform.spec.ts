import { readFile } from 'node:fs/promises';
import { type BrowserContext, type Download, expect, type Page, test } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ADMIN } from './environment.mjs';

/**
 * One story on one database, through the real browser, API and PostgreSQL: an account is created,
 * a CV is written and downloaded, it is charged once, and payments settle the bill.
 */
test.describe.configure({ mode: 'serial' });

const USER = { name: 'Asha Gurung', email: 'asha@e2e.test', password: 'My-own-secret-1' };

let adminContext: BrowserContext;
let userContext: BrowserContext;
let admin: Page;
let user: Page;
let temporaryPassword = '';

/** What the browser refused because of the content security policy. */
const blocked: string[] = [];

test.beforeAll(async ({ browser }) => {
  adminContext = await browser.newContext();
  userContext = await browser.newContext();
  for (const context of [adminContext, userContext]) {
    context.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) blocked.push(message.text());
    });
  }
  admin = await adminContext.newPage();
  user = await userContext.newPage();
});
test.afterAll(async () => {
  await adminContext.close();
  await userContext.close();
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

async function readPdf(download: Download): Promise<{ pages: number; text: string }> {
  const data = new Uint8Array(await readFile(await download.path()));
  const task = getDocument({ data, verbosity: 0 });
  const document = await task.promise;
  let text = '';
  for (let number = 1; number <= document.numPages; number += 1) {
    const { items } = await (await document.getPage(number)).getTextContent();
    text += `${items.map((item) => ('str' in item ? item.str : '')).join(' ')}\n`;
  }
  const pages = document.numPages;
  await task.destroy();
  return { pages, text: text.replaceAll(/\s+/g, ' ') };
}

const sections = (page: Page) => page.getByRole('navigation', { name: 'CV sections' });
const saved = (page: Page) => expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
/** A figure is its label and its amount, one under the other. */
const figure = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator('xpath=..').filter({ hasText: 'NPR' });
const transactions = (page: Page) =>
  page.getByRole('table', { name: 'Charges and payments' }).locator('tbody tr');

async function newCv(page: Page, title: string) {
  await page.goto('/cvs');
  await page.getByRole('button', { name: 'New CV' }).first().click();
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'Create CV' }).click();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible();
}

test('nobody can register, and every page asks for a sign-in', async () => {
  for (const path of ['/', '/cvs', '/admin', '/admin/users']) {
    await user.goto(path);
    await expect(user.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  }
  await expect(user.getByRole('link', { name: /register|sign up/i })).toHaveCount(0);
  for (const path of ['/api/auth/register', '/api/auth/signup', '/api/users']) {
    const response = await user.request.post(path, { data: { email: 'x@e2e.test' } });
    expect([401, 404]).toContain(response.status());
  }
});

test('an administrator creates a user', async () => {
  await signIn(admin, ADMIN.email, ADMIN.password);
  await expect(admin.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await admin.getByRole('link', { name: 'Users' }).click();
  await admin.getByRole('button', { name: 'New user' }).click();
  const dialog = admin.getByRole('dialog');
  await dialog.getByLabel('Full name').fill(USER.name);
  await dialog.getByLabel('Email').fill(USER.email);
  await dialog.getByRole('button', { name: 'Generate a password' }).click();
  temporaryPassword = await dialog.getByLabel('Temporary password', { exact: true }).inputValue();
  await dialog.getByRole('button', { name: 'Create user' }).click();
  await expect(admin.getByText(`${USER.name} can now sign in`)).toBeVisible();
  await expect(dialog).toContainText(temporaryPassword);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(admin.getByRole('link', { name: USER.name })).toBeVisible();
});

test('the user signs in and has to choose their own password', async () => {
  await signIn(user, USER.email, temporaryPassword);
  await expect(user).toHaveURL('/new-password');
  await user.goto('/cvs');
  await expect(user).toHaveURL('/new-password');
  await user.getByLabel('Temporary password', { exact: true }).fill(temporaryPassword);
  await user.getByLabel('New password', { exact: true }).fill(USER.password);
  await user.getByLabel('Repeat the new password', { exact: true }).fill(USER.password);
  await user.getByRole('button', { name: 'Change password' }).click();
  await expect(user.getByRole('heading', { name: `Hello, ${USER.name}` })).toBeVisible();
  await expect(figure(user, 'You owe')).toContainText('NPR 0.00');
});

test('the user writes a CV that saves itself', async () => {
  await newCv(user, 'Nurse, Germany');
  await user.getByLabel('First name').fill('Asha');
  await user.getByLabel('Professional title').fill('Registered nurse, आशा');
  await user.getByLabel('City').fill('Pokhara');

  const photo = await user.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const context = canvas.getContext('2d');
    if (context) {
      context.fillStyle = '#0e4194';
      context.fillRect(0, 0, 900, 1200);
    }
    return canvas.toDataURL('image/jpeg').split(',')[1] ?? '';
  });
  await user.getByLabel('Photo file').setInputFiles({
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(photo, 'base64'),
  });
  await expect(user.getByRole('button', { name: 'Replace' })).toBeVisible();

  await sections(user).getByRole('button', { name: /Work experience/ }).click();
  for (const [title, employer] of [
    ['Staff nurse', 'Patan Hospital'],
    ['Senior nurse', 'Western Regional Hospital'],
  ] as const) {
    await user.getByRole('button', { name: 'Add a job' }).click();
    await user.getByLabel('Job title').last().fill(title);
    await user.getByLabel('Employer').last().fill(employer);
  }
  await user.getByRole('button', { name: /^Move Senior nurse.* up$/ }).click();
  await saved(user);

  await user.reload();
  await expect(user.getByRole('img', { name: /page 1 of/ })).toBeVisible({ timeout: 20_000 });
  const entries = user.getByRole('button', { name: /nurse, .*Hospital$/, expanded: false });
  await expect(entries).toHaveText([/Senior nurse/, /Staff nurse/]);
  await sections(user).getByRole('button', { name: 'Personal information' }).click();
  await expect(user.getByLabel('First name')).toHaveValue('Asha');
});

test('writing goes on without a connection and is saved when it returns', async () => {
  const preview = user.getByRole('img', { name: /page 1 of/ });
  const before = await preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
  await userContext.setOffline(true);
  await user.getByLabel('City').fill('Lalitpur');
  await expect(user.getByRole('alert')).toContainText('Not saved. Trying again soon.');
  // The preview needs no server, so it still follows.
  await expect
    .poll(() => preview.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL()))
    .not.toBe(before);
  await userContext.setOffline(false);
  await user.getByRole('button', { name: 'Try now' }).click();
  await saved(user);
  await user.getByLabel('City').fill('Pokhara');
});

test('an incomplete CV is neither downloaded nor charged', async () => {
  await user.getByRole('button', { name: 'Download PDF' }).click();
  await expect(user.getByText('Last name is required. Fix this before you download.')).toBeVisible();
  await expect(user.getByLabel('Last name')).toBeFocused();
  await expect(user.getByRole('alertdialog')).toHaveCount(0);
  await user.getByLabel('Last name').fill('Gurung');
});

test('nothing is charged when the PDF cannot be created', async ({ browser }) => {
  await saved(user);
  const url = user.url();
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route(/\.ttf/, (route) => route.abort());
  await signIn(page, USER.email, USER.password);
  await expect(page.getByRole('heading', { name: /Hello/ })).toBeVisible();
  await page.goto(url);
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await page.getByRole('button', { name: 'Download for NPR 1,000.00' }).click();
  await expect(page.getByText(/nothing was charged/)).toBeVisible();
  await page.goto('/billing');
  await expect(figure(page, 'Outstanding balance')).toContainText('NPR 0.00');
  await expect(page.getByText('Nothing here yet')).toBeVisible();
  await context.close();
});

test('the first download is charged once and the file is a real, readable PDF', async () => {
  await user.getByRole('button', { name: 'Download PDF' }).click();
  await expect(user.getByRole('alertdialog')).toContainText('NPR 1,000.00 is added to your bill');
  const started = user.waitForEvent('download');
  await user.getByRole('button', { name: 'Download for NPR 1,000.00' }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe('CV_Asha_Gurung.pdf');
  const { text } = await readPdf(download);
  for (const part of ['Asha Gurung', 'Registered nurse', 'Pokhara', 'Western Regional Hospital']) {
    expect(text).toContain(part);
  }
  expect(text.indexOf('Senior nurse')).toBeLessThan(text.indexOf('Staff nurse'));
  expect(text).not.toContain('PREVIEW');
  await expect(user.getByText(/NPR 1,000\.00 was added to your bill/)).toBeVisible();
});

test('later downloads are free, also after changes and from the list', async () => {
  await user.getByLabel('Professional title').fill('Intensive care nurse');
  let started = user.waitForEvent('download');
  await user.getByRole('button', { name: 'Download PDF' }).click();
  expect((await readPdf(await started)).text).toContain('Intensive care nurse');
  await expect(user.getByRole('alertdialog')).toHaveCount(0);

  await user.getByRole('link', { name: 'Back to my CVs' }).click();
  started = user.waitForEvent('download');
  await user.getByRole('button', { name: 'Download Nurse, Germany' }).click();
  expect((await readPdf(await started)).text).toContain('Intensive care nurse');

  await user.getByRole('link', { name: 'Billing' }).click();
  await expect(figure(user, 'Outstanding balance')).toContainText('NPR 1,000.00');
  await expect(transactions(user)).toHaveCount(1);
  await expect(transactions(user)).toContainText(['Nurse, Germany']);
});

test('two windows downloading a new CV at the same moment are charged once', async () => {
  await newCv(user, 'Hospital role in Malta');
  await user.getByLabel('First name').fill('Asha');
  await user.getByLabel('Last name').fill('Gurung');
  await saved(user);
  const second = await userContext.newPage();
  await second.goto(user.url());
  const pages = [user, second];
  for (const page of pages) {
    await page.getByRole('button', { name: 'Download PDF' }).click();
    await expect(page.getByRole('button', { name: 'Download for NPR 1,000.00' })).toBeVisible();
  }
  await Promise.all(
    pages.map(async (page) => {
      const started = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Download for NPR 1,000.00' }).click();
      await started;
    }),
  );
  await second.close();
  await user.goto('/billing');
  await expect(figure(user, 'Charged in total')).toContainText('NPR 2,000.00');
  await expect(transactions(user)).toHaveCount(2);
});

test('a user cannot reach the admin area, by page or by request', async () => {
  await user.goto('/admin/payments');
  await expect(user).toHaveURL('/dashboard');
  const { accessToken } = await (await user.request.post('/api/auth/refresh')).json();
  const headers = { authorization: `Bearer ${accessToken}` };
  for (const path of ['users', 'admin/payments', 'admin/reports/overview', 'admin/audit-logs']) {
    expect((await user.request.get(`/api/${path}`, { headers })).status()).toBe(403);
  }
  const payment = { userId: crypto.randomUUID(), amountMinor: 100_000, method: 'CASH' };
  expect((await user.request.post('/api/admin/payments', { headers, data: payment })).status()).toBe(403);
});

test('a partial payment lowers the balance, and an overpayment becomes credit', async () => {
  await admin.goto('/admin/users');
  await admin.getByRole('link', { name: USER.name }).click();
  await expect(figure(admin, 'Outstanding balance')).toContainText('NPR 2,000.00');

  const pay = async (amount: string, method: string, reference: string) => {
    await admin.getByRole('button', { name: 'Record payment' }).click();
    const dialog = admin.getByRole('dialog');
    await dialog.getByLabel('Amount (NPR)').fill(amount);
    await dialog.getByLabel('Method').click();
    await admin.getByRole('option', { name: method }).click();
    await dialog.getByLabel('Reference number (optional)').fill(reference);
    await dialog.getByRole('button', { name: 'Record payment' }).click();
    await expect(dialog).toHaveCount(0);
  };
  await pay('1,500', 'eSewa', 'ES-1001');
  await expect(figure(admin, 'Outstanding balance')).toContainText('NPR 500.00');
  await expect(transactions(admin).filter({ hasText: 'Nurse, Germany' })).toContainText('Paid');
  await expect(transactions(admin).filter({ hasText: 'Hospital role in Malta' })).toContainText('Part paid');

  await pay('700', 'Cash', '');
  await expect(figure(admin, 'Outstanding balance')).toContainText('NPR 0.00');
  await expect(admin.getByText('NPR 200.00', { exact: false }).first()).toBeVisible();

  await user.goto('/billing');
  await expect(figure(user, 'Outstanding balance')).toContainText('NPR 0.00');
  await expect(figure(user, 'Paid in total')).toContainText('NPR 2,200.00');
  // Paid charges and the payments behind them all stay on record.
  await expect(transactions(user)).toHaveCount(4);
});

test('a new price applies to the next CV only, and credit pays towards it', async () => {
  await admin.goto('/admin/pricing');
  await admin.getByLabel('New price (NPR)').fill('1200');
  await admin.getByRole('button', { name: 'Change price' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Change price' }).click();
  await expect(admin.getByRole('table')).toContainText('NPR 1,200.00');

  await newCv(user, 'Academic CV');
  await user.getByLabel('First name').fill('Asha');
  await user.getByLabel('Last name').fill('Gurung');
  await user.getByRole('button', { name: 'Download PDF' }).click();
  const started = user.waitForEvent('download');
  await user.getByRole('button', { name: 'Download for NPR 1,200.00' }).click();
  await started;
  await user.goto('/billing');
  await expect(figure(user, 'Charged in total')).toContainText('NPR 3,200.00');
  await expect(figure(user, 'Outstanding balance')).toContainText('NPR 1,000.00');
});

test('reports, exports and the activity log agree with what happened', async () => {
  await admin.goto('/admin/reports');
  await expect(figure(admin, 'Collected')).toContainText('NPR 2,200.00');
  await expect(figure(admin, 'Charged')).toContainText('NPR 3,200.00');
  await admin.getByRole('button', { name: 'Export CSV' }).click();
  const started = admin.waitForEvent('download');
  await admin.getByRole('menuitem', { name: /Payments/ }).click();
  const csv = await readFile(await (await started).path(), 'utf8');
  expect(csv).toContain('ES-1001');
  expect(csv.trim().split('\n')).toHaveLength(3);

  await admin.goto('/admin/activity');
  for (const action of ['Recorded payment', 'Charged for CV', 'Created user', 'Changed price']) {
    await expect(admin.getByText(action, { exact: true }).first()).toBeVisible();
  }
  await admin.goto('/admin/cvs');
  await expect(admin.getByRole('table', { name: `CVs of ${USER.name}` }).locator('tbody tr')).toHaveCount(3);
});

test('removing CVs never removes a charge', async () => {
  await newCv(user, 'Just a draft');
  await user.getByRole('link', { name: 'Back to my CVs' }).click();
  const remove = async (title: string, action: string) => {
    await user.getByRole('button', { name: `More for ${title}` }).click();
    await user.getByRole('menuitem', { name: action }).click();
    await user.getByRole('alertdialog').getByRole('button', { name: action }).click();
    await expect(user.getByRole('button', { name: `More for ${title}` })).toHaveCount(0);
  };
  await remove('Just a draft', 'Delete');
  await remove('Academic CV', 'Archive');
  await user.goto('/billing');
  await expect(figure(user, 'Charged in total')).toContainText('NPR 3,200.00');

  await user.goto('/cvs?view=archived');
  await user.getByRole('button', { name: 'Restore Academic CV' }).click();
  await user.goto('/cvs');
  await expect(user.getByRole('link', { name: 'Academic CV' })).toBeVisible();
});

test('a deactivated user is signed out and cannot come back', async () => {
  await admin.goto('/admin/users');
  await admin.getByRole('link', { name: USER.name }).click();
  await admin.getByRole('button', { name: 'Deactivate' }).click();
  await admin.getByRole('alertdialog').getByRole('button', { name: 'Deactivate' }).click();
  await expect(admin.getByRole('button', { name: 'Activate', exact: true })).toBeVisible();

  await user.goto('/billing');
  await expect(user.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await signIn(user, USER.email, USER.password);
  await expect(user.getByRole('alert')).toBeVisible();
  await expect(user).toHaveURL(/\/login/);
});

test('the content security policy is on and gets in the way of nothing', async () => {
  const response = await user.request.get('/login');
  expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(blocked).toEqual([]);
});

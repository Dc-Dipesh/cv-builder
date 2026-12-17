import {
  type AdminUserBilling,
  type CvDetail,
  type CvTemplate,
  emptyCvData,
  type Session,
  type SessionUser,
  type User,
} from '@europass/shared';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** A stand-in for the API. Any request a test did not expect fails that test. */
export const server = setupServer();

export const url = (path: string) => `*/api${path}`;

export const apiError = (statusCode: number, code: string, message: string) =>
  HttpResponse.json({ statusCode, code, message }, { status: statusCode });

export const USER: SessionUser = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'asha@example.com',
  fullName: 'Asha Gurung',
  role: 'USER',
  mustChangePassword: false,
};
export const ADMIN: SessionUser = {
  ...USER,
  id: '22222222-2222-4222-8222-222222222222',
  email: 'admin@example.com',
  fullName: 'Admin Person',
  role: 'ADMIN',
};

export const session = (user: SessionUser): Session => ({
  accessToken: `token-for-${user.email}`,
  expiresIn: 900,
  user,
});

export const signedIn = (user: SessionUser) =>
  http.post(url('/auth/refresh'), () => HttpResponse.json(session(user)));
export const signedOut = () =>
  http.post(url('/auth/refresh'), () => apiError(401, 'UNAUTHENTICATED', 'Please sign in'));

export const TEMPLATES: CvTemplate[] = [
  {
    id: '33333333-3333-4333-8333-333333333331',
    key: 'europass-classic',
    name: 'Europass Classic',
    description: 'Dates on the left',
    accentColor: '#0E4194',
    isActive: true,
    isDefault: true,
  },
  {
    id: '33333333-3333-4333-8333-333333333332',
    key: 'minimal-ats',
    name: 'Minimal ATS-Friendly',
    description: 'One column',
    accentColor: '#111827',
    isActive: true,
    isDefault: false,
  },
];

export const CV_ID = '44444444-4444-4444-8444-444444444444';

export function cvDetail(overrides: Partial<CvDetail> = {}): CvDetail {
  const [template] = TEMPLATES;
  if (!template) throw new Error('No template');
  return {
    id: CV_ID,
    title: 'Nurse, Germany',
    candidateName: '',
    status: 'DRAFT',
    revision: 1,
    template,
    photoVersion: null,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    firstDownloadedAt: null,
    archivedAt: null,
    downloadCount: 0,
    owner: { id: USER.id, fullName: USER.fullName, email: USER.email },
    data: emptyCvData(),
    ...overrides,
  };
}

export const managedUser = (overrides: Partial<User> = {}): User => ({
  id: USER.id,
  email: USER.email,
  fullName: USER.fullName,
  phone: null,
  role: 'USER',
  isActive: true,
  mustChangePassword: false,
  lastLoginAt: null,
  createdAt: '2026-12-01T08:00:00.000Z',
  ...overrides,
});

export const CHARGE_IDS = [
  '55555555-5555-4555-8555-555555555551',
  '55555555-5555-4555-8555-555555555552',
] as const;

export function userBilling(overrides: Partial<AdminUserBilling> = {}): AdminUserBilling {
  const charge = { amountMinor: 100_000, paidMinor: 0, remainingMinor: 100_000, currency: 'NPR' };
  return {
    currency: 'NPR',
    chargeCount: 2,
    totalChargedMinor: 200_000,
    totalPaidMinor: 0,
    outstandingMinor: 200_000,
    unappliedCreditMinor: 0,
    currentPriceMinor: 100_000,
    totalCvs: 2,
    downloadedCvs: 2,
    user: { id: USER.id, fullName: USER.fullName, email: USER.email, isActive: true },
    openCharges: [
      {
        ...charge,
        id: CHARGE_IDS[0],
        cvId: CV_ID,
        cvTitle: 'First CV',
        createdAt: '2026-11-01T08:00:00.000Z',
      },
      {
        ...charge,
        id: CHARGE_IDS[1],
        cvId: '44444444-4444-4444-8444-444444444445',
        cvTitle: 'Second CV',
        createdAt: '2026-12-01T08:00:00.000Z',
      },
    ],
    ...overrides,
  };
}

export const page = <T>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 20 });

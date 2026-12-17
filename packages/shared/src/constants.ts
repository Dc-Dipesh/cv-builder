export const ROLE_NAMES = ['ADMIN', 'USER'] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

export const CV_STATUSES = ['DRAFT', 'DOWNLOADED'] as const;
export type CvStatus = (typeof CV_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'ESEWA', 'KHALTI', 'OTHER'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  ESEWA: 'eSewa',
  KHALTI: 'Khalti',
  OTHER: 'Other',
};

/** Templates are rendered in the browser, so a key must match a component shipped in the web app. */
export const TEMPLATE_KEYS = [
  'europass-classic',
  'modern-professional',
  'minimal-ats',
  'europass-new',
] as const;
export type TemplateKey = (typeof TEMPLATE_KEYS)[number];

/** Machine-readable error codes the web app reacts to. */
export const ERROR_CODES = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  CV_REVISION_CONFLICT: 'CV_REVISION_CONFLICT',
  CV_ARCHIVED: 'CV_ARCHIVED',
  CV_INCOMPLETE: 'CV_INCOMPLETE',
  TEMPLATE_UNAVAILABLE: 'TEMPLATE_UNAVAILABLE',
  PRICING_NOT_CONFIGURED: 'PRICING_NOT_CONFIGURED',
  INVALID_ALLOCATION: 'INVALID_ALLOCATION',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL: 'INTERNAL',
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

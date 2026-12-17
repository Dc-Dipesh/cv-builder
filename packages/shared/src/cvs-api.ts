import { z } from 'zod';
import { isoDateTimeSchema, paginationQuerySchema, searchSchema, uuidSchema } from './common.js';
import { CV_STATUSES, TEMPLATE_KEYS } from './constants.js';
import { cvDataDraftSchema } from './cv.js';

const titleSchema = z.string().trim().min(1, 'Give the CV a title').max(120);

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a six-digit hex colour such as #0E4194');

export const cvTemplateSchema = z.object({
  id: z.string(),
  key: z.enum(TEMPLATE_KEYS),
  name: z.string(),
  description: z.string(),
  accentColor: z.string(),
  isActive: z.boolean(),
  isDefault: z.boolean(),
});
export type CvTemplate = z.infer<typeof cvTemplateSchema>;

export const updateCvTemplateSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter a name').max(80),
    description: z.string().trim().max(300),
    accentColor: hexColorSchema,
    isActive: z.boolean(),
    isDefault: z.literal(true, 'Choose another template as the default instead'),
  })
  .partial()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Nothing to update',
  });
export type UpdateCvTemplateInput = z.infer<typeof updateCvTemplateSchema>;

export const createCvSchema = z.object({
  title: titleSchema,
  templateId: uuidSchema.optional().describe('Defaults to the default template'),
});
export type CreateCvInput = z.infer<typeof createCvSchema>;

export const updateCvSchema = z
  .object({
    revision: z
      .number()
      .int()
      .min(1)
      .describe('The revision these changes are based on. A stale value is rejected with 409.'),
    title: titleSchema.optional(),
    templateId: uuidSchema.optional(),
    data: cvDataDraftSchema.optional(),
  })
  .refine((value) => Boolean(value.title ?? value.templateId ?? value.data), {
    message: 'Nothing to update',
  });
export type UpdateCvInput = z.infer<typeof updateCvSchema>;

export const listCvsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  status: z.enum(CV_STATUSES).optional(),
  archived: z.enum(['true', 'false']).default('false'),
});
export type ListCvsQuery = z.infer<typeof listCvsQuerySchema>;

export const cvSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  candidateName: z.string(),
  status: z.enum(CV_STATUSES),
  revision: z.number().int(),
  template: cvTemplateSchema.pick({ id: true, key: true, name: true, accentColor: true }),
  photoVersion: z.string().nullable().describe('Changes whenever the photo does; null without one'),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  firstDownloadedAt: isoDateTimeSchema.nullable(),
  archivedAt: isoDateTimeSchema.nullable(),
  downloadCount: z.number().int(),
});
export type CvSummary = z.infer<typeof cvSummarySchema>;

const personRef = z.object({ id: z.string(), fullName: z.string(), email: z.string() });

export const cvDetailSchema = cvSummarySchema.extend({
  owner: personRef,
  data: cvDataDraftSchema,
});
export type CvDetail = z.infer<typeof cvDetailSchema>;

export const deleteCvResultSchema = z.object({
  outcome: z.enum(['deleted', 'archived']).describe('Billed CVs are archived, never deleted'),
});
export type DeleteCvResult = z.infer<typeof deleteCvResultSchema>;

export const downloadCvSchema = z.object({
  revision: z.number().int().min(1).describe('The revision the PDF was generated from'),
  fileSizeBytes: z
    .number()
    .int()
    .min(1, 'The generated PDF is empty')
    .max(50_000_000)
    .describe('Size of the PDF generated in the browser'),
});
export type DownloadCvInput = z.infer<typeof downloadCvSchema>;

export const downloadResultSchema = z.object({
  downloadId: z.string(),
  charged: z.boolean().describe('True only for the first download of this CV'),
  chargeAmountMinor: z.number().int().nullable(),
  currency: z.string(),
  outstandingMinor: z.number().int(),
  firstDownloadedAt: isoDateTimeSchema,
});
export type DownloadResult = z.infer<typeof downloadResultSchema>;

export const cvDownloadSchema = z.object({
  id: z.string(),
  createdAt: isoDateTimeSchema,
  cvRevision: z.number().int(),
  candidateName: z.string(),
  templateName: z.string(),
  charged: z.boolean(),
});
export type CvDownload = z.infer<typeof cvDownloadSchema>;

export const adminListCvsQuerySchema = paginationQuerySchema.extend({
  search: searchSchema,
  status: z.enum(CV_STATUSES).optional(),
  userId: uuidSchema.optional(),
  archived: z.enum(['true', 'false', 'all']).default('all'),
});
export type AdminListCvsQuery = z.infer<typeof adminListCvsQuerySchema>;

/** Pages count users. Each carries its 50 most recently edited matches. */
export const adminCvGroupSchema = z.object({
  user: personRef.extend({ isActive: z.boolean() }),
  totalCvs: z.number().int().describe('How many of this user’s CVs match'),
  cvs: z.array(cvSummarySchema),
});
export type AdminCvGroup = z.infer<typeof adminCvGroupSchema>;

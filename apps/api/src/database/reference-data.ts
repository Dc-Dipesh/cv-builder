import { DEFAULT_CURRENCY } from '@europass/shared';
import type { Db } from './prisma.service.js';

const ROLES = [
  { name: 'ADMIN', description: 'Manages users, pricing, payments and reports' },
  { name: 'USER', description: 'Creates and downloads CVs' },
] as const;

const TEMPLATES = [
  {
    key: 'europass-classic',
    name: 'Europass Classic',
    description: 'The familiar two-column layout with dates on the left and a CEFR language grid.',
    accentColor: '#0E4194',
    isDefault: true,
    sortOrder: 1,
  },
  {
    key: 'modern-professional',
    name: 'Modern Professional',
    description: 'A coloured side panel for contact details and skills, with experience up front.',
    accentColor: '#0F5257',
    isDefault: false,
    sortOrder: 2,
  },
  {
    key: 'minimal-ats',
    name: 'Minimal ATS-Friendly',
    description: 'One plain column with standard headings that applicant tracking systems read well.',
    accentColor: '#1F2937',
    isDefault: false,
    sortOrder: 3,
  },
  {
    key: 'europass-new',
    name: 'New Europass',
    description: 'A grey header with a round photo, ruled sections and the full language table.',
    accentColor: '#575757',
    isDefault: false,
    sortOrder: 4,
  },
];

/** Safe to run on every deploy: it adds what is missing and never overwrites an admin's changes. */
export async function seedReferenceData(db: Db, initialPriceMinor: number): Promise<void> {
  for (const { name, description } of ROLES) {
    await db.role.upsert({ where: { name }, create: { name, description }, update: {} });
  }
  for (const template of TEMPLATES) {
    await db.cvTemplate.upsert({ where: { key: template.key }, create: template, update: {} });
  }
  if ((await db.pricingSetting.count()) === 0) {
    await db.pricingSetting.create({
      data: {
        amountMinor: initialPriceMinor,
        currency: DEFAULT_CURRENCY,
        note: 'Initial price',
      },
    });
  }
}

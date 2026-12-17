import { z } from 'zod';

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const SKILL_LEVELS = ['BASIC', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];
export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  BASIC: 'Basic',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

export const CEFR_SKILLS = [
  'listening',
  'reading',
  'spokenInteraction',
  'spokenProduction',
  'writing',
] as const;
export type CefrSkill = (typeof CEFR_SKILLS)[number];
export const CEFR_SKILL_LABELS: Record<CefrSkill, string> = {
  listening: 'Listening',
  reading: 'Reading',
  spokenInteraction: 'Spoken interaction',
  spokenProduction: 'Spoken production',
  writing: 'Writing',
};

/** Every section except personal information, which always comes first. */
export const CV_SECTIONS = [
  'summary',
  'workExperience',
  'education',
  'technicalSkills',
  'professionalSkills',
  'digitalSkills',
  'languages',
  'projects',
  'certifications',
  'volunteering',
  'awards',
  'publications',
  'hobbies',
  'references',
  'additional',
] as const;
export type CvSection = (typeof CV_SECTIONS)[number];

export const CV_SECTION_LABELS: Record<CvSection, string> = {
  summary: 'Professional summary',
  workExperience: 'Work experience',
  education: 'Education and training',
  technicalSkills: 'Technical skills',
  professionalSkills: 'Professional skills',
  digitalSkills: 'Digital skills',
  languages: 'Language skills',
  projects: 'Projects',
  certifications: 'Certifications',
  volunteering: 'Volunteer experience',
  awards: 'Awards and achievements',
  publications: 'Publications',
  hobbies: 'Hobbies and interests',
  references: 'References',
  additional: 'Additional information',
};

const PARTIAL_DATE = /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/;
const PHONE = /^[+()\d\s.\-/]{5,32}$/;
const WEB_URL = /^https?:\/\/([a-z\d-]+\.)+[a-z\d-]{2,}(:\d{1,5})?([/?#]\S*)?$/i;

/** Accepts "linkedin.com/in/x" as well as full URLs; returns null for anything unsafe to link to. */
export function toSafeUrl(value: string): string | null {
  const trimmed = value.trim();
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return WEB_URL.test(candidate) ? candidate : null;
}

/**
 * One definition, two strictness levels, so the two can never drift apart:
 * - draft: shape and size limits only. Autosave must accept half-finished entries.
 * - complete: what the form shows as errors and what the API requires before a billed download.
 */
function buildCvDataSchema(complete: boolean) {
  const text = (max: number) => z.string().max(max, `Use at most ${max} characters`);
  const required = (max: number, message: string) =>
    complete ? text(max).refine((value) => value.trim() !== '', message) : text(max);
  const checked = (max: number, test: (value: string) => boolean, message: string) =>
    complete
      ? text(max).refine((value) => value.trim() === '' || test(value.trim()), message)
      : text(max);

  const url = () => checked(500, (value) => toSafeUrl(value) !== null, 'Enter a valid web address');
  const phone = () => checked(32, (value) => PHONE.test(value), 'Enter a valid phone number');
  const email = () =>
    checked(254, (value) => z.email().safeParse(value).success, 'Enter a valid email address');
  const partialDate = () =>
    checked(7, (value) => PARTIAL_DATE.test(value), 'Choose a year, or a month and year');
  const fullDate = () =>
    checked(10, (value) => z.iso.date().safeParse(value).success, 'Enter a valid date');

  const id = z.string().min(1).max(64);
  const list = <T extends z.ZodType>(item: T) => z.array(item).max(60, 'Too many entries');

  const period = { startDate: partialDate(), endDate: partialDate(), current: z.boolean() };
  const endsAfterStart = (value: { startDate: string; endDate: string; current: boolean }) => {
    if (!complete || value.current || !value.startDate || !value.endDate) return true;
    // Compare at the precision both dates share: "2020-05" to "2020" is fine.
    const precision = Math.min(value.startDate.length, value.endDate.length);
    return value.endDate.slice(0, precision) >= value.startDate.slice(0, precision);
  };
  const periodError = { path: ['endDate'], message: 'End date is before the start date' };

  const skillLevel = z.enum(['', ...SKILL_LEVELS]);
  const cefr = z.enum(['', ...CEFR_LEVELS]);

  return z.object({
    personal: z.object({
      firstName: required(80, 'First name is required'),
      lastName: required(80, 'Last name is required'),
      headline: text(160),
      email: email(),
      phone: phone(),
      address: text(200),
      city: text(100),
      postalCode: text(20),
      country: text(100),
      dateOfBirth: fullDate(),
      nationality: text(100),
      gender: text(40),
      drivingLicence: text(60),
      website: url(),
      linkedin: url(),
      github: url(),
      showPhoto: z.boolean(),
    }),
    summary: text(3000),
    workExperience: list(
      z
        .object({
          id,
          jobTitle: required(160, 'Job title is required'),
          employer: required(160, 'Employer is required'),
          city: text(100),
          country: text(100),
          ...period,
          description: text(5000),
        })
        .refine(endsAfterStart, periodError),
    ),
    education: list(
      z
        .object({
          id,
          qualification: required(200, 'Qualification is required'),
          institution: required(200, 'Institution is required'),
          fieldOfStudy: text(160),
          city: text(100),
          country: text(100),
          ...period,
          grade: text(80),
          description: text(3000),
        })
        .refine(endsAfterStart, periodError),
    ),
    technicalSkills: list(
      z.object({
        id,
        name: required(120, 'Skill is required'),
        level: skillLevel,
        details: text(500),
      }),
    ),
    professionalSkills: list(
      z.object({ id, name: required(120, 'Skill is required'), details: text(500) }),
    ),
    digitalSkills: list(
      z.object({
        id,
        name: required(120, 'Skill is required'),
        level: skillLevel,
        details: text(500),
      }),
    ),
    languages: list(
      z.object({
        id,
        name: required(80, 'Language is required'),
        isNative: z.boolean(),
        listening: cefr,
        reading: cefr,
        spokenInteraction: cefr,
        spokenProduction: cefr,
        writing: cefr,
      }),
    ),
    projects: list(
      z
        .object({
          id,
          name: required(160, 'Project name is required'),
          role: text(120),
          url: url(),
          ...period,
          technologies: text(300),
          description: text(3000),
        })
        .refine(endsAfterStart, periodError),
    ),
    certifications: list(
      z.object({
        id,
        name: required(200, 'Certification name is required'),
        issuer: text(160),
        issueDate: partialDate(),
        expiryDate: partialDate(),
        credentialId: text(120),
        url: url(),
      }),
    ),
    volunteering: list(
      z
        .object({
          id,
          role: required(160, 'Role is required'),
          organisation: required(160, 'Organisation is required'),
          city: text(100),
          country: text(100),
          ...period,
          description: text(3000),
        })
        .refine(endsAfterStart, periodError),
    ),
    awards: list(
      z.object({
        id,
        title: required(200, 'Title is required'),
        issuer: text(160),
        date: partialDate(),
        description: text(2000),
      }),
    ),
    publications: list(
      z.object({
        id,
        title: required(300, 'Title is required'),
        authors: text(300),
        publisher: text(200),
        date: partialDate(),
        url: url(),
        description: text(2000),
      }),
    ),
    hobbies: list(
      z.object({ id, name: required(120, 'Hobby or interest is required'), description: text(500) }),
    ),
    references: list(
      z.object({
        id,
        name: required(160, 'Name is required'),
        position: text(160),
        organisation: text(160),
        email: email(),
        phone: phone(),
        relationship: text(120),
      }),
    ),
    additional: list(
      z.object({ id, title: required(160, 'Title is required'), content: text(3000) }),
    ),
    layout: z.object({
      order: z.array(z.enum(CV_SECTIONS)).max(CV_SECTIONS.length),
      hidden: z.array(z.enum(CV_SECTIONS)).max(CV_SECTIONS.length),
    }),
  });
}

export const cvDataDraftSchema = buildCvDataSchema(false);
export const cvDataCompleteSchema = buildCvDataSchema(true);
export type CvData = z.infer<typeof cvDataDraftSchema>;

/** Section keys whose value is a list of entries. */
export type CvListSection = Exclude<CvSection, 'summary'>;
export type CvEntry<S extends CvListSection> = CvData[S][number];

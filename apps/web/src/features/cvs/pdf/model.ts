import {
  candidateName,
  CEFR_SKILLS,
  type CefrSkill,
  CV_SECTION_LABELS,
  type CvData,
  type CvSection,
  SKILL_LEVEL_LABELS,
  toSafeUrl,
  visibleSections,
} from '@europass/shared';

/**
 * What a CV says, with every formatting decision that templates share already made. Templates only
 * decide where things go, so all of them always show the same content.
 */
export interface CvView {
  name: string;
  headline: string;
  contact: ContactItem[];
  details: { label: string; value: string }[];
  sections: SectionView[];
}

export interface ContactItem {
  kind: 'email' | 'phone' | 'address' | 'website' | 'linkedin' | 'github';
  label: string;
  text: string;
  href: string | null;
}

export type Block = { kind: 'paragraph' | 'bullet'; text: string };

export interface Entry {
  id: string;
  period: string;
  title: string;
  /** Employer, school, issuer or authors. */
  affiliation: string;
  /** City and country. */
  place: string;
  /** Affiliation and place on one line. */
  subtitle: string;
  notes: string[];
  link: { text: string; href: string } | null;
  body: Block[];
}

export interface Skill {
  id: string;
  name: string;
  level: string;
  details: string;
}

export interface ForeignLanguage {
  id: string;
  name: string;
  levels: Record<CefrSkill, string>;
}

type Content =
  | { kind: 'text'; body: Block[] }
  | { kind: 'entries'; entries: Entry[] }
  | { kind: 'skills'; skills: Skill[] }
  | { kind: 'languages'; native: string[]; foreign: ForeignLanguage[] };

export type SectionView = { key: CvSection; title: string } & Content;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2022-05" to "May 2022"; a year on its own stays a year. */
export function formatPartialDate(value: string): string {
  const [year = '', month] = value.split('-');
  return month ? `${MONTHS[Number(month) - 1] ?? ''} ${year}`.trim() : year;
}

export function formatPeriod(entry: {
  startDate: string;
  endDate: string;
  current: boolean;
}): string {
  const start = formatPartialDate(entry.startDate);
  const end = entry.current ? 'Present' : formatPartialDate(entry.endDate);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end;
}

function formatFullDate(value: string): string {
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return '';
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? ''} ${year}`;
}

const BULLET = /^\s*[-*•‣·]\s+/;

/** Lines that start with a dash, star or dot become bullets; other lines are paragraphs. */
export function toBlocks(text: string): Block[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) =>
      BULLET.test(line)
        ? { kind: 'bullet', text: line.replace(BULLET, '').trim() }
        : { kind: 'paragraph', text: line.trim() },
    );
}

const join = (separator: string, ...parts: string[]) =>
  parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(separator);

const stripProtocol = (url: string) => url.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

function toLink(url: string): Entry['link'] {
  const href = toSafeUrl(url);
  return href ? { text: stripProtocol(url), href } : null;
}

const entry = (
  id: string,
  title: string,
  rest: Partial<Omit<Entry, 'id' | 'title' | 'subtitle'>>,
): Entry => ({
  id,
  title: title.trim(),
  period: '',
  affiliation: '',
  place: '',
  subtitle: join(', ', rest.affiliation ?? '', rest.place ?? ''),
  notes: [],
  link: null,
  body: [],
  ...rest,
  ...(rest.notes && { notes: rest.notes.filter(Boolean) }),
});

const labelled = (label: string, value: string) => (value.trim() ? `${label}: ${value.trim()}` : '');

function toContent(data: CvData, section: CvSection): Content {
  switch (section) {
    case 'summary':
      return { kind: 'text', body: toBlocks(data.summary) };
    case 'workExperience':
      return {
        kind: 'entries',
        entries: data.workExperience.map((item) =>
          entry(item.id, item.jobTitle, {
            period: formatPeriod(item),
            affiliation: item.employer.trim(),
            place: join(', ', item.city, item.country),
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'education':
      return {
        kind: 'entries',
        entries: data.education.map((item) =>
          entry(item.id, item.qualification, {
            period: formatPeriod(item),
            affiliation: item.institution.trim(),
            place: join(', ', item.city, item.country),
            notes: [labelled('Field of study', item.fieldOfStudy), labelled('Grade', item.grade)],
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'technicalSkills':
    case 'digitalSkills':
      return {
        kind: 'skills',
        skills: data[section].map(({ id, name, level, details }) => ({
          id,
          name: name.trim(),
          level: level && SKILL_LEVEL_LABELS[level],
          details: details.trim(),
        })),
      };
    case 'professionalSkills':
      return {
        kind: 'skills',
        skills: data.professionalSkills.map(({ id, name, details }) => ({
          id,
          name: name.trim(),
          level: '',
          details: details.trim(),
        })),
      };
    case 'languages':
      return {
        kind: 'languages',
        native: data.languages.filter((item) => item.isNative).map((item) => item.name.trim()),
        foreign: data.languages
          .filter((item) => !item.isNative)
          .map((item) => ({
            id: item.id,
            name: item.name.trim(),
            levels: Object.fromEntries(
              CEFR_SKILLS.map((skill) => [skill, item[skill]]),
            ) as Record<CefrSkill, string>,
          })),
      };
    case 'projects':
      return {
        kind: 'entries',
        entries: data.projects.map((item) =>
          entry(item.id, item.name, {
            period: formatPeriod(item),
            affiliation: item.role.trim(),
            notes: [labelled('Technologies', item.technologies)],
            link: toLink(item.url),
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'certifications':
      return {
        kind: 'entries',
        entries: data.certifications.map((item) =>
          entry(item.id, item.name, {
            period: formatPartialDate(item.issueDate),
            affiliation: item.issuer.trim(),
            notes: [
              labelled('Credential ID', item.credentialId),
              labelled('Valid until', formatPartialDate(item.expiryDate)),
            ],
            link: toLink(item.url),
          }),
        ),
      };
    case 'volunteering':
      return {
        kind: 'entries',
        entries: data.volunteering.map((item) =>
          entry(item.id, item.role, {
            period: formatPeriod(item),
            affiliation: item.organisation.trim(),
            place: join(', ', item.city, item.country),
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'awards':
      return {
        kind: 'entries',
        entries: data.awards.map((item) =>
          entry(item.id, item.title, {
            period: formatPartialDate(item.date),
            affiliation: item.issuer.trim(),
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'publications':
      return {
        kind: 'entries',
        entries: data.publications.map((item) =>
          entry(item.id, item.title, {
            period: formatPartialDate(item.date),
            affiliation: join('. ', item.authors, item.publisher),
            link: toLink(item.url),
            body: toBlocks(item.description),
          }),
        ),
      };
    case 'hobbies':
      return {
        kind: 'skills',
        skills: data.hobbies.map(({ id, name, description }) => ({
          id,
          name: name.trim(),
          level: '',
          details: description.trim(),
        })),
      };
    case 'references':
      return {
        kind: 'entries',
        entries: data.references.map((item) =>
          entry(item.id, item.name, {
            affiliation: join(', ', item.position, item.organisation),
            notes: [item.relationship.trim(), join('  |  ', item.email, item.phone)],
          }),
        ),
      };
    case 'additional':
      return {
        kind: 'entries',
        entries: data.additional.map((item) =>
          entry(item.id, item.title, { body: toBlocks(item.content) }),
        ),
      };
  }
}

export function toCvView(data: CvData): CvView {
  const { personal } = data;
  const address = join(
    ', ',
    personal.address,
    join(' ', personal.postalCode, personal.city),
    personal.country,
  );
  const web = (kind: ContactItem['kind'], label: string, value: string): ContactItem => ({
    kind,
    label,
    text: stripProtocol(value),
    href: toSafeUrl(value),
  });
  const contact: ContactItem[] = [
    { kind: 'address', label: 'Address', text: address, href: null },
    { kind: 'phone', label: 'Phone', text: personal.phone.trim(), href: null },
    {
      kind: 'email',
      label: 'Email',
      text: personal.email.trim(),
      href: `mailto:${personal.email.trim()}`,
    },
    web('website', 'Website', personal.website),
    web('linkedin', 'LinkedIn', personal.linkedin),
    web('github', 'GitHub', personal.github),
  ];
  return {
    name: candidateName(data),
    headline: personal.headline.trim(),
    contact: contact.filter(({ text }) => text !== ''),
    details: [
      { label: 'Date of birth', value: formatFullDate(personal.dateOfBirth) },
      { label: 'Nationality', value: personal.nationality.trim() },
      { label: 'Gender', value: personal.gender.trim() },
      { label: 'Driving licence', value: personal.drivingLicence.trim() },
    ].filter(({ value }) => value !== ''),
    sections: visibleSections(data).map(
      (key): SectionView => ({ key, title: CV_SECTION_LABELS[key], ...toContent(data, key) }),
    ),
  };
}

import {
  CEFR_LEVELS,
  CEFR_SKILL_LABELS,
  CEFR_SKILLS,
  type CvData,
  type CvListSection,
  SKILL_LEVEL_LABELS,
  SKILL_LEVELS,
} from '@europass/shared';
import type { ComponentType } from 'react';
import { CheckboxField, SelectField, TextareaField, TextField } from '@/components/forms/fields';
import { useCvForm } from './editor-context';
import { PartialDateField, PeriodFields } from './partial-date-field';

interface ListSection {
  addLabel: string;
  emptyHint: string;
  /** Shown as the entry's heading until it has a name. */
  unnamed: string;
  /** Short entries are always open; long ones fold up. */
  compact: boolean;
  describe: (data: CvData, index: number) => string;
  Fields: ComponentType<{ index: number }>;
}

const Text = TextField<CvData>;
const Area = TextareaField<CvData>;
const Choice = SelectField<CvData>;

const WIDE = 'sm:col-span-2';
const BULLET_HINT = 'Start a line with a dash (-) to make it a bullet point.';
const joined = (...parts: (string | undefined)[]) => parts.filter((part) => part?.trim()).join(', ');

const LEVEL_OPTIONS = SKILL_LEVELS.map((value) => ({ value, label: SKILL_LEVEL_LABELS[value] }));
const CEFR_OPTIONS = CEFR_LEVELS.map((value) => ({ value, label: value }));

function WorkFields({ index }: { index: number }) {
  const path = `workExperience.${index}` as const;
  return (
    <>
      <Text name={`${path}.jobTitle`} label="Job title" maxLength={160} className={WIDE} />
      <Text name={`${path}.employer`} label="Employer" maxLength={160} className={WIDE} />
      <Text name={`${path}.city`} label="City" maxLength={100} />
      <Text name={`${path}.country`} label="Country" maxLength={100} />
      <PeriodFields path={path} currentLabel="I work here now" />
      <Area
        name={`${path}.description`}
        label="What you did and achieved"
        hint={BULLET_HINT}
        rows={6}
        maxLength={5000}
        className={WIDE}
      />
    </>
  );
}

function EducationFields({ index }: { index: number }) {
  const path = `education.${index}` as const;
  return (
    <>
      <Text name={`${path}.qualification`} label="Qualification" maxLength={200} className={WIDE} />
      <Text name={`${path}.institution`} label="School or university" maxLength={200} className={WIDE} />
      <Text name={`${path}.fieldOfStudy`} label="Field of study" maxLength={160} />
      <Text name={`${path}.grade`} label="Grade" maxLength={80} />
      <Text name={`${path}.city`} label="City" maxLength={100} />
      <Text name={`${path}.country`} label="Country" maxLength={100} />
      <PeriodFields path={path} currentLabel="I study here now" />
      <Area
        name={`${path}.description`}
        label="Main subjects or thesis"
        hint={BULLET_HINT}
        maxLength={3000}
        className={WIDE}
      />
    </>
  );
}

function LevelledSkillFields({
  index,
  section,
}: {
  index: number;
  section: 'technicalSkills' | 'digitalSkills';
}) {
  return (
    <>
      <Text name={`${section}.${index}.name`} label="Skill" maxLength={120} />
      <Choice
        name={`${section}.${index}.level`}
        label="Level"
        options={LEVEL_OPTIONS}
        noneLabel="Not stated"
      />
      <Text name={`${section}.${index}.details`} label="Details" maxLength={500} className={WIDE} />
    </>
  );
}

function ProfessionalSkillFields({ index }: { index: number }) {
  return (
    <>
      <Text
        name={`professionalSkills.${index}.name`}
        label="Skill"
        placeholder="Such as team leadership"
        maxLength={120}
      />
      <Text
        name={`professionalSkills.${index}.details`}
        label="Where you used it"
        maxLength={500}
      />
    </>
  );
}

function LanguageFields({ index }: { index: number }) {
  const path = `languages.${index}` as const;
  const isNative = useCvForm().watch(`${path}.isNative`);
  return (
    <>
      <Text name={`${path}.name`} label="Language" maxLength={80} />
      <CheckboxField<CvData>
        name={`${path}.isNative`}
        label="Mother tongue"
        className="self-end pb-2"
      />
      {!isNative && (
        <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${WIDE}`}>
          {CEFR_SKILLS.map((skill) => (
            <Choice
              key={skill}
              name={`${path}.${skill}`}
              label={CEFR_SKILL_LABELS[skill]}
              options={CEFR_OPTIONS}
              noneLabel="Not stated"
            />
          ))}
          <p className="col-span-full text-sm text-muted-foreground">
            A1 and A2: basic. B1 and B2: independent. C1 and C2: proficient.
          </p>
        </div>
      )}
    </>
  );
}

function ProjectFields({ index }: { index: number }) {
  const path = `projects.${index}` as const;
  return (
    <>
      <Text name={`${path}.name`} label="Project" maxLength={160} className={WIDE} />
      <Text name={`${path}.role`} label="Your role" maxLength={120} />
      <Text name={`${path}.url`} label="Web address" inputMode="url" maxLength={500} />
      <PeriodFields path={path} currentLabel="Still running" />
      <Text name={`${path}.technologies`} label="Tools or technologies" maxLength={300} className={WIDE} />
      <Area
        name={`${path}.description`}
        label="Description"
        hint={BULLET_HINT}
        maxLength={3000}
        className={WIDE}
      />
    </>
  );
}

function CertificationFields({ index }: { index: number }) {
  const path = `certifications.${index}` as const;
  return (
    <>
      <Text name={`${path}.name`} label="Certificate" maxLength={200} className={WIDE} />
      <Text name={`${path}.issuer`} label="Issued by" maxLength={160} />
      <Text name={`${path}.credentialId`} label="Certificate number" maxLength={120} />
      <PartialDateField name={`${path}.issueDate`} label="Issued" />
      <PartialDateField name={`${path}.expiryDate`} label="Valid until" />
      <Text
        name={`${path}.url`}
        label="Web address"
        inputMode="url"
        maxLength={500}
        className={WIDE}
      />
    </>
  );
}

function VolunteeringFields({ index }: { index: number }) {
  const path = `volunteering.${index}` as const;
  return (
    <>
      <Text name={`${path}.role`} label="Role" maxLength={160} className={WIDE} />
      <Text name={`${path}.organisation`} label="Organisation" maxLength={160} className={WIDE} />
      <Text name={`${path}.city`} label="City" maxLength={100} />
      <Text name={`${path}.country`} label="Country" maxLength={100} />
      <PeriodFields path={path} currentLabel="I volunteer here now" />
      <Area
        name={`${path}.description`}
        label="Description"
        hint={BULLET_HINT}
        maxLength={3000}
        className={WIDE}
      />
    </>
  );
}

function AwardFields({ index }: { index: number }) {
  const path = `awards.${index}` as const;
  return (
    <>
      <Text name={`${path}.title`} label="Award or achievement" maxLength={200} className={WIDE} />
      <Text name={`${path}.issuer`} label="Given by" maxLength={160} />
      <PartialDateField name={`${path}.date`} label="Date" />
      <Area name={`${path}.description`} label="Description" maxLength={2000} className={WIDE} />
    </>
  );
}

function PublicationFields({ index }: { index: number }) {
  const path = `publications.${index}` as const;
  return (
    <>
      <Text name={`${path}.title`} label="Title" maxLength={300} className={WIDE} />
      <Text name={`${path}.authors`} label="Authors" maxLength={300} className={WIDE} />
      <Text name={`${path}.publisher`} label="Journal or publisher" maxLength={200} />
      <PartialDateField name={`${path}.date`} label="Published" />
      <Text
        name={`${path}.url`}
        label="Web address"
        inputMode="url"
        maxLength={500}
        className={WIDE}
      />
      <Area name={`${path}.description`} label="Summary" maxLength={2000} className={WIDE} />
    </>
  );
}

function HobbyFields({ index }: { index: number }) {
  return (
    <>
      <Text name={`hobbies.${index}.name`} label="Hobby or interest" maxLength={120} />
      <Text name={`hobbies.${index}.description`} label="Details" maxLength={500} />
    </>
  );
}

function ReferenceFields({ index }: { index: number }) {
  const path = `references.${index}` as const;
  return (
    <>
      <Text name={`${path}.name`} label="Name" maxLength={160} />
      <Text
        name={`${path}.relationship`}
        label="How they know you"
        placeholder="Such as line manager"
        maxLength={120}
      />
      <Text name={`${path}.position`} label="Position" maxLength={160} />
      <Text name={`${path}.organisation`} label="Organisation" maxLength={160} />
      <Text name={`${path}.email`} label="Email" type="email" maxLength={254} />
      <Text name={`${path}.phone`} label="Phone" type="tel" maxLength={32} />
    </>
  );
}

function AdditionalFields({ index }: { index: number }) {
  return (
    <>
      <Text name={`additional.${index}.title`} label="Heading" maxLength={160} className={WIDE} />
      <Area
        name={`additional.${index}.content`}
        label="Text"
        hint={BULLET_HINT}
        maxLength={3000}
        className={WIDE}
      />
    </>
  );
}

export const LIST_SECTIONS: Record<CvListSection, ListSection> = {
  workExperience: {
    addLabel: 'Add a job',
    emptyHint: 'List your jobs with the most recent one first.',
    unnamed: 'New job',
    compact: false,
    describe: (data, index) =>
      joined(data.workExperience[index]?.jobTitle, data.workExperience[index]?.employer),
    Fields: WorkFields,
  },
  education: {
    addLabel: 'Add education or training',
    emptyHint: 'List degrees, school leaving certificates and courses, most recent first.',
    unnamed: 'New qualification',
    compact: false,
    describe: (data, index) =>
      joined(data.education[index]?.qualification, data.education[index]?.institution),
    Fields: EducationFields,
  },
  technicalSkills: {
    addLabel: 'Add a technical skill',
    emptyHint: 'Skills specific to your trade, such as equipment, methods or software.',
    unnamed: 'New skill',
    compact: true,
    describe: (data, index) => data.technicalSkills[index]?.name ?? '',
    Fields: ({ index }) => <LevelledSkillFields index={index} section="technicalSkills" />,
  },
  professionalSkills: {
    addLabel: 'Add a professional skill',
    emptyHint: 'How you work with people and organise things, such as negotiation or planning.',
    unnamed: 'New skill',
    compact: true,
    describe: (data, index) => data.professionalSkills[index]?.name ?? '',
    Fields: ProfessionalSkillFields,
  },
  digitalSkills: {
    addLabel: 'Add a digital skill',
    emptyHint: 'Office programs, online tools and anything else you do on a computer.',
    unnamed: 'New skill',
    compact: true,
    describe: (data, index) => data.digitalSkills[index]?.name ?? '',
    Fields: ({ index }) => <LevelledSkillFields index={index} section="digitalSkills" />,
  },
  languages: {
    addLabel: 'Add a language',
    emptyHint: 'Start with your mother tongue, then add other languages with their levels.',
    unnamed: 'New language',
    compact: true,
    describe: (data, index) => data.languages[index]?.name ?? '',
    Fields: LanguageFields,
  },
  projects: {
    addLabel: 'Add a project',
    emptyHint: 'Projects that show what you can do, at work or outside it.',
    unnamed: 'New project',
    compact: false,
    describe: (data, index) => data.projects[index]?.name ?? '',
    Fields: ProjectFields,
  },
  certifications: {
    addLabel: 'Add a certificate',
    emptyHint: 'Licences and certificates, with their validity if they expire.',
    unnamed: 'New certificate',
    compact: false,
    describe: (data, index) => data.certifications[index]?.name ?? '',
    Fields: CertificationFields,
  },
  volunteering: {
    addLabel: 'Add volunteer work',
    emptyHint: 'Unpaid work for a charity, school or community.',
    unnamed: 'New volunteer role',
    compact: false,
    describe: (data, index) =>
      joined(data.volunteering[index]?.role, data.volunteering[index]?.organisation),
    Fields: VolunteeringFields,
  },
  awards: {
    addLabel: 'Add an award',
    emptyHint: 'Prizes, scholarships and other recognition.',
    unnamed: 'New award',
    compact: false,
    describe: (data, index) => data.awards[index]?.title ?? '',
    Fields: AwardFields,
  },
  publications: {
    addLabel: 'Add a publication',
    emptyHint: 'Articles, books, reports and theses you wrote or helped write.',
    unnamed: 'New publication',
    compact: false,
    describe: (data, index) => data.publications[index]?.title ?? '',
    Fields: PublicationFields,
  },
  hobbies: {
    addLabel: 'Add a hobby or interest',
    emptyHint: 'Optional. A few words are enough.',
    unnamed: 'New hobby',
    compact: true,
    describe: (data, index) => data.hobbies[index]?.name ?? '',
    Fields: HobbyFields,
  },
  references: {
    addLabel: 'Add a reference',
    emptyHint: 'People an employer may contact. Ask them before you add their details.',
    unnamed: 'New reference',
    compact: false,
    describe: (data, index) => data.references[index]?.name ?? '',
    Fields: ReferenceFields,
  },
  additional: {
    addLabel: 'Add information',
    emptyHint: 'Anything that fits nowhere else, such as availability or memberships.',
    unnamed: 'New item',
    compact: false,
    describe: (data, index) => data.additional[index]?.title ?? '',
    Fields: AdditionalFields,
  },
};

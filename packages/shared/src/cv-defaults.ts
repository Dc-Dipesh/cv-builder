import { CV_SECTIONS, type CvData, type CvEntry, type CvListSection, type CvSection } from './cv.js';

export function emptyCvData(): CvData {
  return {
    personal: {
      firstName: '',
      lastName: '',
      headline: '',
      email: '',
      phone: '',
      address: '',
      city: '',
      postalCode: '',
      country: '',
      dateOfBirth: '',
      nationality: '',
      gender: '',
      drivingLicence: '',
      website: '',
      linkedin: '',
      github: '',
      showPhoto: true,
    },
    summary: '',
    workExperience: [],
    education: [],
    technicalSkills: [],
    professionalSkills: [],
    digitalSkills: [],
    languages: [],
    projects: [],
    certifications: [],
    volunteering: [],
    awards: [],
    publications: [],
    hobbies: [],
    references: [],
    additional: [],
    layout: { order: [...CV_SECTIONS], hidden: [] },
  };
}

const place = { city: '', country: '' };
const period = { startDate: '', endDate: '', current: false };

/** Blank entries used when someone presses "Add". */
export const emptyCvEntries: { [S in CvListSection]: Omit<CvEntry<S>, 'id'> } = {
  workExperience: { jobTitle: '', employer: '', ...place, ...period, description: '' },
  education: {
    qualification: '',
    institution: '',
    fieldOfStudy: '',
    ...place,
    ...period,
    grade: '',
    description: '',
  },
  technicalSkills: { name: '', level: '', details: '' },
  professionalSkills: { name: '', details: '' },
  digitalSkills: { name: '', level: '', details: '' },
  languages: {
    name: '',
    isNative: false,
    listening: '',
    reading: '',
    spokenInteraction: '',
    spokenProduction: '',
    writing: '',
  },
  projects: { name: '', role: '', url: '', ...period, technologies: '', description: '' },
  certifications: { name: '', issuer: '', issueDate: '', expiryDate: '', credentialId: '', url: '' },
  volunteering: { role: '', organisation: '', ...place, ...period, description: '' },
  awards: { title: '', issuer: '', date: '', description: '' },
  publications: { title: '', authors: '', publisher: '', date: '', url: '', description: '' },
  hobbies: { name: '', description: '' },
  references: { name: '', position: '', organisation: '', email: '', phone: '', relationship: '' },
  additional: { title: '', content: '' },
};

/** Sections in the chosen order, including any added to the platform since the CV was saved. */
export function orderedSections(data: CvData): CvSection[] {
  const chosen = new Set(data.layout.order);
  return [...chosen, ...CV_SECTIONS.filter((section) => !chosen.has(section))];
}

export function isSectionFilled(data: CvData, section: CvSection): boolean {
  return section === 'summary' ? data.summary.trim() !== '' : data[section].length > 0;
}

/** Sections that will actually appear on the page. */
export function visibleSections(data: CvData): CvSection[] {
  return orderedSections(data).filter(
    (section) => !data.layout.hidden.includes(section) && isSectionFilled(data, section),
  );
}

export function candidateName(data: CvData): string {
  return `${data.personal.firstName.trim()} ${data.personal.lastName.trim()}`.trim();
}

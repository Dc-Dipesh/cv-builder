import { type CvData, emptyCvData } from '@europass/shared';

/** A small square JPEG, which is what the API stores for every upload. */
export const PHOTO =
  'data:image/jpeg;base64,/9j/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCABgAGADASIAAhEBAxEB/8QAGgABAAIDAQAAAAAAAAAAAAAAAAQGAQMFAv/EACgQAAICAQIEBgMBAAAAAAAAAAABAgMRBAUUIUFREjEyYXGRIlKx4f/EABgBAQEBAQEAAAAAAAAAAAAAAAABAwQC/8QAGxEBAQACAwEAAAAAAAAAAAAAAAECAyExQRH/2gAMAwEAAhEDEQA/AOyADZgAAAAAAAAAAAAAAAAAGJSUYuUnhJZbA82210Vuds1GK6s5lu+1ReKqpTXdvBytfrJ6y9ybaguUY9kRjDLZfG+Oqeu9VvtUni2qUF3TydOq2u+tTqmpRfVFOJOg1k9HepJtwfKUe6GOy+mWqeLWDEZKUVKLymspmTdgAAAAABE3WThttzXZL7aRLNOrp4jS2VdZR5fPQl6WdqiDLTjJprDXJowcjsADKTlJJLLfJIC0bVJz22lvs19PBLNOkp4fS11dYx5/PU3HXOnHewAFQAAAAAcvc9q4iTuowrH6ovyl/pw7aLaXi2uUX7ot05wrj4pyjGPdvCIs910MHh6iL+E3/DPLXK0x2WcK3VRbc8VVyk/ZHc2zauHkrr8OxemK8o/6SIbroZvC1EV8pr+kqE4WR8UJRlHunlDHXJyZbLeHoAGjMAAAAADj7lvUaW6tLiU1yc35L47jfdwdMeGplicl+bXRdiul+DZdfbfPx3WSnL3ZrAKgbKb7aJ+KqyUH7M1gCxbbvUbmqtViE3yU15P57HYKKWLYtwd0eGulmcV+DfVdiWK7AAIB5nNV1ynL0xTbPRD3ebhtl7X64+3gCq33SvvnbPzm8msA9IAAAAABs090qL4Ww84PJrAF4hNWVxnH0ySaPRD2ibntlDf64+ngmHlX/9k=';

/** A realistic CV that fills every section and runs to more than one page. */
export function fullCv(): CvData {
  const data = emptyCvData();
  Object.assign(data.personal, {
    firstName: 'Asha',
    lastName: 'Gurung',
    headline: 'Registered nurse and clinical educator',
    email: 'asha.gurung@example.com',
    phone: '+977 980-1234567',
    address: 'Lakeside Road 12',
    city: 'Pokhara',
    postalCode: '33700',
    country: 'Nepal',
    dateOfBirth: '1992-04-13',
    nationality: 'Nepali',
    drivingLicence: 'B',
    website: 'ashagurung.example.com',
    linkedin: 'https://www.linkedin.com/in/asha-gurung',
  });
  data.summary =
    'Registered nurse with nine years of experience in intensive and emergency care. Trains junior staff and leads quality improvement projects across three hospital departments.';
  const duties = [
    'Cared for up to six intensive care patients per shift, including ventilated patients.',
    '- Introduced a medication checklist that reduced reported errors by 31 percent in one year',
    '- Trained 24 newly qualified nurses in emergency triage and infection control',
    '- Coordinated patient transfers with four district hospitals',
  ].join('\n');
  data.workExperience = [
    ['Senior staff nurse', 'Western Regional Hospital', '2021-03', '', true],
    ['Staff nurse', 'Patan Hospital', '2018-01', '2021-02', false],
    ['Junior nurse', 'Teaching Hospital Maharajgunj', '2016-06', '2017-12', false],
    ['Nursing intern', 'Community Health Centre', '2015-07', '2016-05', false],
  ].map(([jobTitle, employer, startDate, endDate, current], index) => ({
    id: `work-${index}`,
    jobTitle: jobTitle as string,
    employer: employer as string,
    city: 'Kathmandu',
    country: 'Nepal',
    startDate: startDate as string,
    endDate: endDate as string,
    current: current as boolean,
    description: duties,
  }));
  data.education = [
    {
      id: 'edu-1',
      qualification: 'Bachelor of Science in Nursing',
      institution: 'Tribhuvan University',
      fieldOfStudy: 'Nursing',
      city: 'Kathmandu',
      country: 'Nepal',
      startDate: '2012',
      endDate: '2016',
      current: false,
      grade: 'First division',
      description: 'Thesis on infection control in rural clinics.',
    },
  ];
  data.technicalSkills = [
    { id: 't1', name: 'Ventilator management', level: 'EXPERT', details: 'Adult and paediatric' },
    { id: 't2', name: 'Wound care', level: 'ADVANCED', details: '' },
  ];
  data.professionalSkills = [{ id: 'p1', name: 'Team leadership', details: 'Teams of up to 12' }];
  data.digitalSkills = [
    { id: 'd1', name: 'Electronic health records', level: 'ADVANCED', details: 'OpenMRS' },
  ];
  data.languages = [
    {
      id: 'l1',
      name: 'Nepali',
      isNative: true,
      listening: '',
      reading: '',
      spokenInteraction: '',
      spokenProduction: '',
      writing: '',
    },
    {
      id: 'l2',
      name: 'English',
      isNative: false,
      listening: 'C1',
      reading: 'C1',
      spokenInteraction: 'B2',
      spokenProduction: 'B2',
      writing: 'C1',
    },
    {
      id: 'l3',
      name: 'German',
      isNative: false,
      listening: 'B1',
      reading: 'B1',
      spokenInteraction: 'A2',
      spokenProduction: 'A2',
      writing: '',
    },
  ];
  data.projects = [
    {
      id: 'pr1',
      name: 'Safe Handover',
      role: 'Project lead',
      url: 'https://handover.example.org',
      startDate: '2022-01',
      endDate: '2022-11',
      current: false,
      technologies: 'SBAR, OpenMRS',
      description: 'A structured shift handover now used on 14 wards.',
    },
  ];
  data.certifications = [
    {
      id: 'c1',
      name: 'Advanced Cardiac Life Support',
      issuer: 'American Heart Association',
      issueDate: '2023-05',
      expiryDate: '2025-05',
      credentialId: 'ACLS-4471',
      url: '',
    },
  ];
  data.volunteering = [
    {
      id: 'v1',
      role: 'Health camp volunteer',
      organisation: 'Nepal Red Cross Society',
      city: 'Gorkha',
      country: 'Nepal',
      startDate: '2015',
      endDate: '2019',
      current: false,
      description: 'Basic screening in remote villages.',
    },
  ];
  data.awards = [
    {
      id: 'a1',
      title: 'Nurse of the Year',
      issuer: 'Ministry of Health',
      date: '2022',
      description: '',
    },
  ];
  data.publications = [
    {
      id: 'pu1',
      title: 'Reducing medication errors in intensive care',
      authors: 'A. Gurung, B. Thapa',
      publisher: 'Journal of Nepal Health Research',
      date: '2023-02',
      url: 'https://journal.example.org/articles/reducing-medication-errors-in-intensive-care-units',
      description: '',
    },
  ];
  data.hobbies = [{ id: 'h1', name: 'Trekking', description: 'Annapurna region' }];
  data.references = [
    {
      id: 'r1',
      name: 'Dr. Bikash Thapa',
      position: 'Head of Intensive Care',
      organisation: 'Western Regional Hospital',
      email: 'bikash.thapa@example.com',
      phone: '+977 61-520000',
      relationship: 'Line manager',
    },
  ];
  data.additional = [
    { id: 'x1', title: 'Availability', content: 'Available from March 2027. Open to relocation.' },
  ];
  return data;
}

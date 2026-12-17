import { describe, expect, it } from 'vitest';
import { cvDataCompleteSchema, cvDataDraftSchema, toSafeUrl, type CvData } from './cv.js';
import { emptyCvData, emptyCvEntries, orderedSections, visibleSections } from './cv-defaults.js';

function named(): CvData {
  const data = emptyCvData();
  data.personal.firstName = 'Asha';
  data.personal.lastName = 'Gurung';
  return data;
}

const messages = (data: CvData) =>
  cvDataCompleteSchema.safeParse(data).error?.issues.map((issue) => issue.message) ?? [];

describe('CV data schemas', () => {
  it('accepts a blank CV as a draft but not as complete', () => {
    expect(cvDataDraftSchema.safeParse(emptyCvData()).success).toBe(true);
    expect(messages(emptyCvData())).toEqual(['First name is required', 'Last name is required']);
  });

  it('accepts a named CV as complete', () => {
    expect(messages(named())).toEqual([]);
  });

  it('lets a draft hold half-finished values that a complete CV rejects', () => {
    const data = named();
    data.personal.email = 'asha@';
    data.workExperience = [{ id: '1', ...emptyCvEntries.workExperience }];
    expect(cvDataDraftSchema.safeParse(data).success).toBe(true);
    expect(messages(data)).toEqual([
      'Enter a valid email address',
      'Job title is required',
      'Employer is required',
    ]);
  });

  it.each([
    ['2022-05', '2021-01', false, false],
    ['2022-05', '2022-04', false, false],
    ['2022-05', '2022', false, true],
    ['2022', '2022-01', false, true],
    ['2022-05', '2021-01', true, true],
    ['2022-05', '', false, true],
  ])('checks the period %s to %s (current: %s)', (startDate, endDate, current, valid) => {
    const data = named();
    data.workExperience = [
      {
        id: '1',
        ...emptyCvEntries.workExperience,
        jobTitle: 'Nurse',
        employer: 'Clinic',
        startDate,
        endDate,
        current,
      },
    ];
    expect(cvDataCompleteSchema.safeParse(data).success).toBe(valid);
  });

  it('enforces size limits even on drafts', () => {
    const data = named();
    data.summary = 'x'.repeat(3001);
    expect(cvDataDraftSchema.safeParse(data).success).toBe(false);
  });
});

describe('sections', () => {
  it('shows only filled, unhidden sections in the chosen order', () => {
    const data = named();
    data.summary = 'Hello';
    data.hobbies = [{ id: '1', name: 'Trekking', description: '' }];
    data.awards = [{ id: '1', ...emptyCvEntries.awards, title: 'Prize' }];
    data.layout = { order: ['hobbies', 'summary'], hidden: ['awards'] };
    expect(visibleSections(data)).toEqual(['hobbies', 'summary']);
    expect(orderedSections(data)).toHaveLength(15);
  });
});

describe('toSafeUrl', () => {
  it.each([
    ['linkedin.com/in/asha', 'https://linkedin.com/in/asha'],
    ['http://example.com', 'http://example.com'],
    ['https://example.com:8080/a?b=c#d', 'https://example.com:8080/a?b=c#d'],
    ['javascript:alert(1)', null],
    ['data:text/html,x', null],
    ['not a url', null],
    ['localhost', null],
    ['', null],
  ])('%j -> %j', (input, expected) => {
    expect(toSafeUrl(input)).toBe(expected);
  });
});

import { emptyCvData } from '@europass/shared';
import { describe, expect, it, vi } from 'vitest';
import { fullCv } from '../../../../test/fixtures';
import { downloadCv, type DownloadSource, type DownloadSteps, findIssues } from './download-cv';

const source: DownloadSource = {
  id: 'cv-1',
  revision: 4,
  data: fullCv(),
  template: { key: 'minimal-ats', accentColor: '#111827' },
  photo: null,
};
const result = {
  downloadId: 'd',
  charged: true,
  chargeAmountMinor: 100,
  currency: 'NPR',
  outstandingMinor: 100,
  firstDownloadedAt: '2026-12-16T00:00:00.000Z',
};

function setup(overrides: Partial<DownloadSteps> = {}) {
  const order: string[] = [];
  const note =
    <A extends unknown[], R>(name: string, step: (...args: A) => R) =>
    (...args: A) => {
      order.push(name);
      return step(...args);
    };
  const steps = {
    render: vi.fn(note('render', overrides.render ?? (async () => new Blob(['12345678'])))),
    record: vi.fn(note('record', overrides.record ?? (async () => result))),
    save: vi.fn(note('save', overrides.save ?? (() => {}))),
  };
  return { steps, order };
}

describe('downloadCv', () => {
  it('creates the PDF, has it recorded, and only then hands it over', async () => {
    const { steps, order } = setup();
    await expect(downloadCv(source, steps)).resolves.toBe(result);
    expect(order).toEqual(['render', 'record', 'save']);
    expect(steps.render).toHaveBeenCalledWith(
      expect.objectContaining({ data: source.data, templateKey: 'minimal-ats', watermark: false }),
    );
    expect(steps.record).toHaveBeenCalledWith('cv-1', { revision: 4, fileSizeBytes: 8 });
    expect(steps.save).toHaveBeenCalledWith(expect.any(Blob), 'CV_Asha_Gurung.pdf');
  });

  it('never tells the server about a PDF that failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { steps, order } = setup({ render: () => Promise.reject(new Error('broken')) });
    await expect(downloadCv(source, steps)).rejects.toThrow('nothing was charged');
    expect(order).toEqual(['render']);
  });

  it('never hands over a file the server did not record', async () => {
    const { steps, order } = setup({ record: () => Promise.reject(new Error('refused')) });
    await expect(downloadCv(source, steps)).rejects.toThrow('refused');
    expect(order).toEqual(['render', 'record']);
  });
});

describe('findIssues', () => {
  it('lists missing names with their place in the form', () => {
    expect(findIssues(emptyCvData())).toEqual([
      { path: 'personal.firstName', message: 'First name is required' },
      { path: 'personal.lastName', message: 'Last name is required' },
    ]);
    expect(findIssues(fullCv())).toEqual([]);
  });
});

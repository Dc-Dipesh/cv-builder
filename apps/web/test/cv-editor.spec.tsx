import { type CvData, type CvDetail, type UpdateCvInput } from '@europass/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveFile } from '@/utils/save-file';
import { fullCv } from './fixtures';
import { apiError, CV_ID, cvDetail, page, server, signedIn, TEMPLATES, url, USER } from './support/api';
import { renderApp } from './support/render';

// The PDF has its own tests. Here it only matters when it is made and what happens if it fails.
const renderCvPdf = vi.hoisted(() => vi.fn());
vi.mock('@/features/cvs/pdf/render', () => ({ renderCvPdf }));
vi.mock('@/features/cvs/preview/pdf-pages', () => ({ PdfPages: () => null }));
vi.mock('@/utils/save-file', async (original) => ({
  ...(await original<typeof import('@/utils/save-file')>()),
  saveFile: vi.fn(),
}));

/** Keeps one CV the way the API does: every save needs the current revision and raises it. */
function serveCv(initial: Partial<CvDetail> = {}) {
  const state = { cv: cvDetail(initial), saves: [] as UpdateCvInput[], downloads: [] as unknown[] };
  server.use(
    signedIn(USER),
    http.get(url('/cv-templates'), () => HttpResponse.json(TEMPLATES)),
    http.get(url('/pricing'), () =>
      HttpResponse.json({ id: 'p', amountMinor: 100_000, currency: 'NPR', effectiveFrom: '2026-01-01' }),
    ),
    http.get(url('/cvs'), () => HttpResponse.json(page([state.cv]))),
    http.get(url(`/cvs/${CV_ID}`), () => HttpResponse.json(state.cv)),
    http.patch(url(`/cvs/${CV_ID}`), async ({ request }) => {
      const body = (await request.json()) as UpdateCvInput;
      if (body.revision !== state.cv.revision) {
        return apiError(409, 'CV_REVISION_CONFLICT', 'Changed somewhere else');
      }
      state.saves.push(body);
      state.cv = {
        ...state.cv,
        title: body.title ?? state.cv.title,
        data: body.data ?? state.cv.data,
        template: TEMPLATES.find(({ id }) => id === body.templateId) ?? state.cv.template,
        revision: state.cv.revision + 1,
      };
      return HttpResponse.json(state.cv);
    }),
    http.post(url(`/cvs/${CV_ID}/download`), async ({ request }) => {
      state.downloads.push(await request.json());
      const charged = state.cv.firstDownloadedAt === null;
      state.cv = { ...state.cv, firstDownloadedAt: '2026-12-16T08:00:00.000Z' };
      return HttpResponse.json({
        downloadId: 'd',
        charged,
        chargeAmountMinor: charged ? 100_000 : null,
        currency: 'NPR',
        outstandingMinor: 100_000,
        firstDownloadedAt: state.cv.firstDownloadedAt,
      });
    }),
  );
  return state;
}

const openEditor = async (path = `/cvs/${CV_ID}`) => {
  const app = renderApp(path);
  await screen.findByRole('button', { name: 'Download PDF' });
  return app;
};
const openSection = (name: RegExp) =>
  userEvent.click(within(screen.getByRole('navigation', { name: 'CV sections' })).getByRole('button', { name }));
// The status is on the page twice, for wide and for narrow screens. CSS, absent here, shows one.
const status = () => screen.getAllByRole('status').map(({ textContent }) => textContent);
const isSaved = () => waitFor(() => expect(status()).toContain('Saved'), { timeout: 5000 });

beforeEach(() => {
  vi.mocked(saveFile).mockClear();
  renderCvPdf.mockReset();
  renderCvPdf.mockResolvedValue(new Blob(['%PDF-'], { type: 'application/pdf' }));
});

describe('creating a CV', () => {
  it('starts a draft with the chosen template and opens it', async () => {
    const state = serveCv();
    let created: unknown;
    server.use(
      http.post(url('/cvs'), async ({ request }) => {
        created = await request.json();
        return HttpResponse.json(state.cv, { status: 201 });
      }),
    );
    const app = renderApp('/cvs');
    await userEvent.click(await screen.findByRole('button', { name: 'New CV' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create CV' }));
    expect(await within(dialog).findByText('Give the CV a title')).toBeVisible();
    expect(created).toBeUndefined();

    await userEvent.type(within(dialog).getByLabelText('Title'), 'Nurse, Germany');
    await userEvent.click(await within(dialog).findByRole('radio', { name: /Minimal ATS/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create CV' }));
    await screen.findByRole('button', { name: 'Download PDF' });
    expect(created).toEqual({ title: 'Nurse, Germany', templateId: TEMPLATES[1]?.id });
    expect(app.path()).toBe(`/cvs/${CV_ID}`);
  });
});

describe('editing', () => {
  it('saves by itself after a pause, once for a burst of typing', async () => {
    const state = serveCv();
    await openEditor();
    await userEvent.type(screen.getByLabelText('First name'), 'Asha');
    expect(status()).toContain('Editing');
    await isSaved();
    expect(state.saves).toHaveLength(1);
    expect(state.saves[0]).toMatchObject({ revision: 1, data: { personal: { firstName: 'Asha' } } });

    await userEvent.type(screen.getByLabelText('Last name'), 'Gurung');
    await isSaved();
    expect(state.saves[1]).toMatchObject({ revision: 2, data: { personal: { lastName: 'Gurung' } } });
  });

  it('does not save when nothing was changed', async () => {
    const state = serveCv({ data: fullCv() });
    await openEditor();
    await userEvent.click(screen.getByLabelText('First name'));
    await openSection(/Work experience/);
    await openSection(/Education/);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(state.saves).toHaveLength(0);
  });

  it('adds, fills in, reorders, deletes and restores entries', async () => {
    const state = serveCv();
    await openEditor(`/cvs/${CV_ID}?section=professionalSkills`);
    const add = await screen.findByRole('button', { name: 'Add a professional skill' });
    await userEvent.click(add);
    await userEvent.type(await screen.findByLabelText('Skill'), 'Planning');
    await userEvent.click(add);
    await waitFor(() => expect(screen.getAllByLabelText('Skill')).toHaveLength(2));
    await userEvent.type(screen.getAllByLabelText('Skill')[1] as HTMLElement, 'Teaching');
    await userEvent.click(screen.getByRole('button', { name: 'Move Teaching up' }));
    const names = () => state.cv.data.professionalSkills.map(({ name }) => name);
    await waitFor(() => expect(names()).toEqual(['Teaching', 'Planning']), { timeout: 5000 });

    await userEvent.click(screen.getByRole('button', { name: 'Delete Teaching' }));
    await waitFor(() => expect(names()).toEqual(['Planning']), { timeout: 5000 });
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(names()).toEqual(['Teaching', 'Planning']), { timeout: 5000 });
    expect(screen.getAllByLabelText('Skill').map((input) => (input as HTMLInputElement).value)).toEqual([
      'Teaching',
      'Planning',
    ]);
  });

  it('hides and moves whole sections', async () => {
    const state = serveCv({ data: fullCv() });
    await openEditor(`/cvs/${CV_ID}?section=education`);
    await userEvent.click(await screen.findByRole('switch', { name: 'Show on CV' }));
    await userEvent.click(screen.getByRole('button', { name: 'Move this section up' }));
    await isSaved();
    expect(state.cv.data.layout.hidden).toContain('education');
    const { order } = state.cv.data.layout;
    expect(order.indexOf('education')).toBeLessThan(order.indexOf('workExperience'));
    expect(screen.getByRole('img', { name: 'Not on the CV' })).toBeInTheDocument();
  });

  it('keeps both versions safe when another window saved first', async () => {
    const state = serveCv();
    await openEditor();
    state.cv = { ...state.cv, revision: 9 };
    await userEvent.type(screen.getByLabelText('First name'), 'Mine');
    const dialog = await screen.findByRole('alertdialog', undefined, { timeout: 5000 });
    expect(within(dialog).getByText('This CV was changed somewhere else')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep this version' }));
    await isSaved();
    expect(state.saves).toHaveLength(1);
    expect(state.saves[0]).toMatchObject({ revision: 9, data: { personal: { firstName: 'Mine' } } });
  });

  it('can load the other version instead', async () => {
    const state = serveCv();
    await openEditor();
    const theirs: CvData = structuredClone(state.cv.data);
    theirs.personal.firstName = 'Theirs';
    state.cv = { ...state.cv, revision: 9, data: theirs };
    await userEvent.type(screen.getByLabelText('First name'), 'Mine');
    const dialog = await screen.findByRole('alertdialog', undefined, { timeout: 5000 });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Load the other version' }));
    await waitFor(() => expect(screen.getByLabelText('First name')).toHaveValue('Theirs'));
    expect(state.saves).toHaveLength(0);
  });

  it('saves before leaving the page', async () => {
    const state = serveCv();
    const app = await openEditor();
    await userEvent.type(screen.getByLabelText('First name'), 'Asha');
    await userEvent.click(screen.getByRole('link', { name: 'Back to my CVs' }));
    expect(await screen.findByRole('heading', { name: 'My CVs' })).toBeVisible();
    expect(app.path()).toBe('/cvs');
    expect(state.saves).toHaveLength(1);
  });
});

describe('downloading', () => {
  it('points at what is missing and charges nothing', async () => {
    const data = fullCv();
    const [first] = data.workExperience;
    if (first) first.employer = '';
    const state = serveCv({ data });
    await openEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    expect(await screen.findByText(/Employer is required\. Fix this/)).toBeVisible();
    // Opens the section and the entry, and puts the cursor in the field.
    const field = await screen.findByLabelText('Employer');
    await waitFor(() => expect(field).toHaveFocus());
    expect(state.downloads).toHaveLength(0);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('asks before the charge, then hands over the file', async () => {
    const state = serveCv({ data: fullCv() });
    await openEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = await within(dialog).findByRole('button', { name: 'Download for NPR 1,000.00' });
    expect(state.downloads).toHaveLength(0);
    await userEvent.click(confirm);
    expect(await screen.findByText(/NPR 1,000\.00 was added to your bill/)).toBeVisible();
    expect(state.downloads).toEqual([{ revision: 1, fileSizeBytes: 5 }]);
    expect(saveFile).toHaveBeenCalledExactlyOnceWith(expect.any(Blob), 'CV_Asha_Gurung.pdf');

    // Every later download goes straight ahead.
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(saveFile).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('saves unsaved changes first, so the file and the bill match the CV', async () => {
    const state = serveCv({ data: fullCv(), firstDownloadedAt: '2026-12-01T08:00:00.000Z' });
    await openEditor();
    renderCvPdf.mockClear();
    await userEvent.type(screen.getByLabelText('Professional title'), ' (ICU)');
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(saveFile).toHaveBeenCalledOnce());
    expect(state.saves).toHaveLength(1);
    expect(state.downloads).toEqual([{ revision: 2, fileSizeBytes: 5 }]);
    const final = renderCvPdf.mock.calls.find(([props]) => props.watermark === false);
    expect(final?.[0].data.personal.headline).toMatch(/ \(ICU\)$/);
  });

  it('charges nothing and saves no file when the PDF cannot be created', async () => {
    const state = serveCv({ data: fullCv() });
    await openEditor();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderCvPdf.mockRejectedValue(new Error('Out of memory'));
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Download for NPR 1,000.00' }));
    expect(await screen.findByText(/nothing was charged/)).toBeVisible();
    expect(state.downloads).toHaveLength(0);
    expect(saveFile).not.toHaveBeenCalled();
  });

  it('saves no file when the server refuses the download', async () => {
    serveCv({ data: fullCv() });
    server.use(
      http.post(url(`/cvs/${CV_ID}/download`), () =>
        apiError(409, 'PRICING_NOT_CONFIGURED', 'No price has been set yet'),
      ),
    );
    await openEditor();
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Download for NPR 1,000.00' }));
    expect(await screen.findByText('No price has been set yet')).toBeVisible();
    expect(saveFile).not.toHaveBeenCalled();
  });
});

// @vitest-environment node
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { CV_SECTION_LABELS, type CvData, emptyCvData, TEMPLATE_KEYS, type TemplateKey } from '@europass/shared';
import { renderToBuffer } from '@react-pdf/renderer';
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CvDocument } from '@/features/cvs/pdf/document';
import { registerFonts } from '@/features/cvs/pdf/fonts';
import { breakWord } from '@/features/cvs/pdf/line-breaks';
import { PANEL_WIDTH } from '@/features/cvs/pdf/modern';
import { fullCv, PHOTO } from './fixtures';

const require = createRequire(import.meta.url);
const latin = dirname(require.resolve('@expo-google-fonts/noto-sans/package.json'));
const devanagari = dirname(require.resolve('@expo-google-fonts/noto-sans-devanagari/package.json'));

beforeAll(() => {
  registerFonts({
    regular: join(latin, '400Regular/NotoSans_400Regular.ttf'),
    italic: join(latin, '400Regular_Italic/NotoSans_400Regular_Italic.ttf'),
    semibold: join(latin, '600SemiBold/NotoSans_600SemiBold.ttf'),
    bold: join(latin, '700Bold/NotoSans_700Bold.ttf'),
    devanagariRegular: join(devanagari, '400Regular/NotoSansDevanagari_400Regular.ttf'),
    devanagariSemibold: join(devanagari, '600SemiBold/NotoSansDevanagari_600SemiBold.ttf'),
    devanagariBold: join(devanagari, '700Bold/NotoSansDevanagari_700Bold.ttf'),
  });
});

interface ReadPdf {
  pages: {
    text: string;
    width: number;
    height: number;
    links: string[];
    images: number;
    /** Every piece of text with its position, measured from the bottom left corner. */
    items: { text: string; x: number; y: number }[];
    /** What each drawn glyph stands for. A joined "fi" would be one glyph with two letters. */
    glyphs: string[];
  }[];
  text: string;
}

/** Renders a CV and reads it back the way a PDF viewer or applicant tracking system would. */
async function render(
  data: CvData,
  templateKey: TemplateKey,
  options: { watermark?: boolean; name?: string; photo?: string } = {},
): Promise<ReadPdf> {
  const buffer = await renderToBuffer(
    <CvDocument
      data={data}
      templateKey={templateKey}
      accentColor="#0E4194"
      photo={options.photo ?? null}
      watermark={options.watermark ?? false}
    />,
  );
  if (process.env.PDF_OUTPUT_DIR && options.name) {
    mkdirSync(process.env.PDF_OUTPUT_DIR, { recursive: true });
    writeFileSync(join(process.env.PDF_OUTPUT_DIR, `${options.name}.pdf`), buffer);
  }
  const document = await getDocument({ data: new Uint8Array(buffer), verbosity: 0 }).promise;
  const pages = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const [, , width = 0, height = 0] = page.view;
    const { items } = await page.getTextContent();
    const annotations = (await page.getAnnotations()) as { url?: string }[];
    const { fnArray, argsArray } = await page.getOperatorList();
    pages.push({
      width,
      height,
      items: items.flatMap((item) =>
        'str' in item && item.str.trim() !== ''
          ? { text: item.str, x: Number(item.transform[4]), y: Number(item.transform[5]) }
          : [],
      ),
      glyphs: argsArray.flatMap((args: unknown[], index) =>
        fnArray[index] === OPS.showText
          ? (args[0] as ({ unicode: string } | number)[]).flatMap((glyph) =>
              typeof glyph === 'object' ? glyph.unicode : [],
            )
          : [],
      ),
      text: items
        .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
        .join('')
        .replace(/\s+/g, ' '),
      links: annotations.flatMap(({ url }) => url ?? []),
      images: fnArray.filter((operation) => operation === OPS.paintImageXObject).length,
    });
  }
  return { pages, text: pages.map(({ text }) => text).join(' ') };
}

describe.each(TEMPLATE_KEYS)('%s', (key) => {
  it('puts every section on A4 pages as selectable text', async () => {
    const { pages, text } = await render(fullCv(), key, { name: key });
    expect(pages.length).toBeGreaterThan(1);
    for (const { width, height } of pages) {
      expect(width).toBeCloseTo(595.28, 0);
      expect(height).toBeCloseTo(841.89, 0);
    }
    for (const expected of [
      'Asha Gurung',
      'Registered nurse and clinical educator',
      'asha.gurung@example.com',
      '33700 Pokhara, Nepal',
      '13 Apr 1992',
      'Senior staff nurse',
      'Mar 2021 – Present',
      'Jan 2018 – Feb 2021',
      'reduced reported errors by 31 percent',
      'Bachelor of Science in Nursing',
      'Grade: First division',
      'Ventilator management',
      'Expert',
      'Team leadership',
      'OpenMRS',
      'Nepali',
      'German',
      'Safe Handover',
      'Advanced Cardiac Life Support',
      'Nepal Red Cross Society',
      'Nurse of the Year',
      'Journal of Nepal Health Research',
      'Trekking',
      'Dr. Bikash Thapa',
      'Available from March 2027',
    ]) {
      // A template may set titles in capitals.
      expect.soft(text.toLowerCase()).toContain(expected.toLowerCase());
    }
    expect(text).toContain(`1 / ${pages.length}`);
    expect(text).not.toContain('PREVIEW');
  });

  it('shows the photo once, unless it is switched off', async () => {
    const data = fullCv();
    const count = ({ pages }: ReadPdf) => pages.map(({ images }) => images);
    const shown = count(await render(data, key, { photo: PHOTO, name: `${key}-photo` }));
    expect(shown[0]).toBe(key === 'minimal-ats' ? 0 : 1);
    expect(shown.slice(1).every((images) => images === 0)).toBe(true);
    data.personal.showPhoto = false;
    expect(count(await render(data, key, { photo: PHOTO })).every((images) => images === 0)).toBe(true);
  });

  it('keeps the links working', async () => {
    const { pages } = await render(fullCv(), key);
    const links = pages.flatMap((page) => page.links);
    expect(links).toContain('mailto:asha.gurung@example.com');
    expect(links).toContain('https://handover.example.org/');
    expect(links.every((link) => /^(https?|mailto):/.test(link))).toBe(true);
  });

  it('renders Nepali, accented Latin, Greek and Cyrillic', async () => {
    const data = fullCv();
    data.personal.firstName = 'आशा';
    data.personal.lastName = 'गुरुङ';
    data.summary = 'नेपाल Zażółć gęślą jaźń. Ελληνικά. Привет. Tiếng Việt.';
    const { text } = await render(data, key, { name: `${key}-unicode` });
    for (const expected of ['Zażółć gęślą jaźń', 'Ελληνικά', 'Привет', 'Tiếng Việt', 'नेपाल']) {
      expect.soft(text).toContain(expected);
    }
  });

  it('never ends a page or column on a heading', async () => {
    const headings = new Set(Object.values(CV_SECTION_LABELS).map((title) => title.toLowerCase()));
    const data = fullCv();
    const summary = data.summary;
    let breaks = 0;
    // Each extra line moves every later heading down, so together these try all the near misses.
    for (let lines = 0; lines < 24; lines += 1) {
      data.summary = `${summary}${'\nAnother line.'.repeat(lines)}`;
      const { pages } = await render(data, key);
      for (const { items } of pages.slice(0, -1)) {
        const body = items.filter(({ y }) => y > 40);
        const columns =
          key === 'modern-professional'
            ? [body.filter(({ x }) => x < PANEL_WIDTH), body.filter(({ x }) => x > PANEL_WIDTH)]
            : [body];
        for (const column of columns) {
          if (column.length === 0) continue;
          const last = column.reduce((lowest, item) => (item.y < lowest.y ? item : lowest));
          expect(headings).not.toContain(last.text.trim().toLowerCase());
          breaks += 1;
        }
      }
    }
    expect(breaks).toBeGreaterThanOrEqual(24);
  }, 60_000);

  it('sets body text with normal line spacing', async () => {
    const data = fullCv();
    data.summary = 'Body text that wraps onto a second line and then a third. '.repeat(5);
    const { pages } = await render(data, key);
    const lines = pages[0]?.items.filter(({ text }) => /wraps|second|third/.test(text)) ?? [];
    expect(lines.length).toBeGreaterThan(2);
    for (let index = 1; index < lines.length; index += 1) {
      expect((lines[index - 1]?.y ?? 0) - (lines[index]?.y ?? 0)).toBeCloseTo(13.3, 0);
    }
  });

  it('can be copied and scanned letter by letter', async () => {
    const data = fullCv();
    data.summary = 'Certified first-line staff officer, qualified in efficient workflows.';
    data.personal.website = 'https://example.org/articles/reducing-medication-errors/in-wards';
    const { pages, text } = await render(data, key);
    expect(text).toContain('Certified first-line staff officer, qualified in efficient workflows.');
    expect(pages.flatMap(({ glyphs }) => glyphs)).not.toContainEqual(
      expect.stringMatching(/^f[fil]+$/),
    );
    // An address may wrap onto a new line, but no character is added to it.
    expect(text.replaceAll(' ', '')).toContain(
      'example.org/articles/reducing-medication-errors/in-wards',
    );
  });

  it('survives a blank CV and extreme content', async () => {
    expect((await render(emptyCvData(), key)).pages).toHaveLength(1);
    const data = fullCv();
    data.summary = 'Long summary. '.repeat(200);
    const [first] = data.workExperience;
    if (first) first.description = 'A long paragraph about one job. '.repeat(150);
    data.personal.website = `example.com/${'very-long-path'.repeat(12)}`;
    // The most the editor accepts.
    data.technicalSkills = Array.from({ length: 60 }, (_, index) => ({
      id: `skill-${index}`,
      name: `Procedure ${index + 1}`,
      level: 'ADVANCED' as const,
      details: 'Performed on adults, children and newborns',
    }));
    const { pages } = await render(data, key, { name: `${key}-extreme` });
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.length).toBeLessThan(9);
    // Counted word by word and without page numbers, since a sentence may cross onto a new page.
    const words = pages.flatMap(({ items }) =>
      items.filter(({ y }) => y > 40).flatMap((item) => item.text.split(/\s+/)),
    );
    for (const word of ['long', 'paragraph', 'about']) {
      expect(words.filter((found) => found === word)).toHaveLength(150);
    }
    expect(words.filter((found) => found === 'newborns')).toHaveLength(60);
    for (const page of pages) expect(page.text.trim().length).toBeGreaterThan(20);
  });

  it('marks an unpaid preview on every page', async () => {
    const { pages } = await render(fullCv(), key, { watermark: true, name: `${key}-watermark` });
    for (const page of pages) expect(page.text).toContain('PREVIEW');
  });
});

it('follows the section order and visibility someone chose', async () => {
  const data = fullCv();
  data.layout = { order: ['languages', 'education', 'workExperience'], hidden: ['awards'] };
  const { text } = await render(data, 'minimal-ats');
  const positions = ['Language skills', 'Education and training', 'Work experience'].map((title) =>
    text.indexOf(title),
  );
  expect(positions).toEqual(positions.toSorted((a, b) => a - b));
  expect(positions[0]).toBeGreaterThan(0);
  expect(text).not.toContain('Nurse of the Year');
});

describe('breakWord', () => {
  const pieces = (word: string) => breakWord(word).map(({ string }) => string);

  it('leaves ordinary words whole', () => {
    expect(pieces('Krankenpfleger')).toEqual(['Krankenpfleger']);
    expect(pieces('asha@example.com')).toEqual(['asha@example.com']);
  });

  it('breaks a web address after punctuation and adds nothing', () => {
    const address = 'linkedin.com/in/asha-gurung-registered-nurse';
    expect(pieces(address)).toEqual([
      'linkedin.',
      'com/',
      'in/',
      'asha-',
      'gurung-',
      'registered-',
      'nurse',
    ]);
    expect(breakWord(address).every(({ hyphen }) => hyphen === null)).toBe(true);
  });

  it('breaks an endless word without parting a letter from its vowel sign', () => {
    const word = 'कि'.repeat(40);
    expect(pieces(word).join('')).toBe(word);
    expect(pieces(word).every((piece) => !/^\p{M}/u.test(piece))).toBe(true);
  });
});

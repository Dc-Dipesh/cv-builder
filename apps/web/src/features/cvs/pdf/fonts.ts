import { Font } from '@react-pdf/renderer';
import { breakWord } from './line-breaks';

export interface FontSources {
  regular: string;
  italic: string;
  semibold: string;
  bold: string;
  devanagariRegular: string;
  devanagariSemibold: string;
  devanagariBold: string;
}

/**
 * Noto Sans covers Latin, Greek, Cyrillic and Vietnamese. Characters it lacks fall through to the
 * Devanagari font. Both are embedded in the PDF, so it looks the same everywhere.
 */
export const FONT_FAMILY = ['Noto Sans', 'Noto Sans Devanagari'];

let isRegistered = false;

export function registerFonts(sources: FontSources): void {
  if (isRegistered) return;
  isRegistered = true;
  Font.register({
    family: 'Noto Sans',
    fonts: [
      { src: sources.regular, fontWeight: 400 },
      { src: sources.italic, fontWeight: 400, fontStyle: 'italic' },
      { src: sources.semibold, fontWeight: 600 },
      { src: sources.bold, fontWeight: 700 },
    ],
  });
  Font.register({
    family: 'Noto Sans Devanagari',
    fonts: [
      { src: sources.devanagariRegular, fontWeight: 400 },
      // Devanagari has no italic, but the family must still answer when italic text needs it.
      { src: sources.devanagariRegular, fontWeight: 400, fontStyle: 'italic' },
      { src: sources.devanagariSemibold, fontWeight: 600 },
      { src: sources.devanagariBold, fontWeight: 700 },
    ],
  });
  Font.registerHyphenationCallback(breakWord);
}

import devanagariBold from '@expo-google-fonts/noto-sans-devanagari/700Bold/NotoSansDevanagari_700Bold.ttf?url';
import devanagariRegular from '@expo-google-fonts/noto-sans-devanagari/400Regular/NotoSansDevanagari_400Regular.ttf?url';
import devanagariSemibold from '@expo-google-fonts/noto-sans-devanagari/600SemiBold/NotoSansDevanagari_600SemiBold.ttf?url';
import bold from '@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url';
import italic from '@expo-google-fonts/noto-sans/400Regular_Italic/NotoSans_400Regular_Italic.ttf?url';
import regular from '@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url';
import semibold from '@expo-google-fonts/noto-sans/600SemiBold/NotoSans_600SemiBold.ttf?url';
import { pdf } from '@react-pdf/renderer';
import { CvDocument, type CvDocumentProps } from './document';
import { registerFonts } from './fonts';

/** Generates the PDF in the browser. Import this file lazily: the engine is large. */
export async function renderCvPdf(props: CvDocumentProps): Promise<Blob> {
  registerFonts({
    regular,
    italic,
    semibold,
    bold,
    devanagariRegular,
    devanagariSemibold,
    devanagariBold,
  });
  const blob = await pdf(<CvDocument {...props} />).toBlob();
  if (blob.size === 0) throw new Error('The PDF came out empty');
  return blob;
}

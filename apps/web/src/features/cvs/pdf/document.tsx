import type { CvData, TemplateKey } from '@europass/shared';
import { Document, Page, StyleSheet, View } from '@react-pdf/renderer';
import type { ComponentType } from 'react';
import { ClassicTemplate } from './classic';
import { FONT_FAMILY } from './fonts';
import { MinimalTemplate } from './minimal';
import { ModernPanel, ModernTemplate, PANEL_WIDTH } from './modern';
import { toCvView } from './model';
import { NewEuropassTemplate } from './new-europass';
import { PAGE_SIDE, PAGE_TOP, PageNumber, type TemplateProps, Watermark } from './parts';

export interface CvDocumentProps {
  data: CvData;
  templateKey: TemplateKey;
  accentColor: string;
  photo: string | null;
  /** Marks a preview of a CV that has not been paid for. */
  watermark: boolean;
}

const styles = StyleSheet.create({
  page: {
    fontFamily: FONT_FAMILY,
    fontSize: 9.5,
    color: '#111827',
    paddingTop: PAGE_TOP,
    paddingBottom: 44,
    // With "fi" drawn as one joined glyph, some CV scanners read "certifcation".
    fontFeatureSettings: { liga: 0, clig: 0, dlig: 0 },
  },
  // Line height is not on the page itself, because there the engine drops the page number. It is a
  // multiple of the font size in the same style, so the two belong together.
  content: { fontSize: 9.5, lineHeight: 1.4 },
  margins: { paddingHorizontal: PAGE_SIDE },
  pageNumber: { position: 'absolute', bottom: 20, right: PAGE_SIDE, fontSize: 8, color: '#6b7280' },
});

const TEMPLATES: Record<TemplateKey, ComponentType<TemplateProps>> = {
  'europass-classic': ClassicTemplate,
  'modern-professional': ModernTemplate,
  'minimal-ats': MinimalTemplate,
  'europass-new': NewEuropassTemplate,
};

export function CvDocument({ data, templateKey, accentColor, photo, watermark }: CvDocumentProps) {
  const view = toCvView(data);
  const Template = TEMPLATES[templateKey];
  const isModern = templateKey === 'modern-professional';
  return (
    <Document title={`CV ${view.name}`.trim()} author={view.name} creator="CV Platform" language="en">
      <Page size="A4" style={[styles.page, isModern ? {} : styles.margins]}>
        {isModern && <ModernPanel accent={accentColor} />}
        <View style={styles.content}>
          <Template
            view={view}
            accent={accentColor}
            photo={data.personal.showPhoto ? photo : null}
          />
        </View>
        <PageNumber
          name={view.name}
          style={[styles.pageNumber, isModern ? { left: PANEL_WIDTH + 24, right: 34 } : {}]}
        />
        {watermark && <Watermark />}
      </Page>
    </Document>
  );
}

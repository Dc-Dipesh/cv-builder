import { Link, StyleSheet, Text, View } from '@react-pdf/renderer';
import { Fragment, type ReactNode } from 'react';
import type { Block, Entry } from './model';

type Style = NonNullable<React.ComponentProps<typeof View>['style']>;

/** Page margins. A template that colours the paper up to its edge has to step over them. */
export const PAGE_TOP = 36;
export const PAGE_SIDE = 42;

export interface TemplateProps {
  view: import('./model').CvView;
  accent: string;
  /** Data URL, or null when there is no photo or it is switched off. */
  photo: string | null;
}

const styles = StyleSheet.create({
  bullet: { flexDirection: 'row' },
  bulletMark: { width: 10 },
  bulletText: { flex: 1 },
  watermark: {
    position: 'absolute',
    top: 380,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 92,
    fontWeight: 700,
    color: '#64748b',
    opacity: 0.14,
    transform: 'rotate(-35deg)',
  },
});

const LINE_HEIGHT = 13.5;
const CHARACTERS_PER_LINE = 70;

/**
 * How much text must fit below a title for it to stay on the page: four lines, or all of it when
 * there is less. An estimate is enough, as it only decides where a page ends.
 */
function roomForText(body: Block[]): number {
  const lines = body.reduce((sum, { text }) => sum + Math.ceil(text.length / CHARACTERS_PER_LINE), 0);
  return Math.min(lines, 4) * LINE_HEIGHT;
}

/** `content` is drawn in place of the plain text when parts of it look different. */
type StyledBlock = Block & { content?: ReactNode };

export interface SectionItem {
  key: string;
  /** Title, dates and other short lines. Never divided between pages. */
  lead?: ReactNode;
  /** Free text, which may continue on the next page. */
  body?: StyledBlock[];
}

interface SectionProps {
  heading: ReactNode;
  items: SectionItem[];
  /** Space between two items. */
  gap: number;
  blockStyle?: Style;
}

/**
 * The heading shares an unbreakable box with the first item's lead, so a page never ends on a
 * heading. Everything is a direct child of the column because the layout engine only looks at
 * neighbours in the same container when it decides where a page may end.
 */
export function Section({ heading, items, gap, blockStyle = {} }: SectionProps) {
  return (
    <>
      {items.map(({ key, lead, body = [] }, index) => (
        <Fragment key={key}>
          <View
            wrap={false}
            minPresenceAhead={roomForText(body)}
            style={index > 0 ? { marginTop: gap } : {}}
          >
            {index === 0 && heading}
            {lead}
          </View>
          {body.map(({ kind, text, content }, line) =>
            kind === 'bullet' ? (
              <View key={line} style={[styles.bullet, blockStyle]}>
                <Text style={styles.bulletMark}>•</Text>
                <Text style={styles.bulletText}>{content ?? text}</Text>
              </View>
            ) : (
              <Text key={line} style={blockStyle}>
                {content ?? text}
              </Text>
            ),
          )}
        </Fragment>
      ))}
    </>
  );
}

export function EntryLink({ link, style }: { link: Entry['link']; style: Style }) {
  return link ? (
    <Link src={link.href} style={style}>
      {link.text}
    </Link>
  ) : null;
}

export function Watermark() {
  return (
    <Text fixed style={styles.watermark}>
      PREVIEW
    </Text>
  );
}

export function PageNumber({ name, style }: { name: string; style: Style }) {
  return (
    <Text
      fixed
      style={style}
      render={({ pageNumber, totalPages }) =>
        totalPages > 1 ? `${name}   ${pageNumber} / ${totalPages}` : ''
      }
    />
  );
}

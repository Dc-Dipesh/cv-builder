import { CEFR_SKILL_LABELS, type CefrSkill } from '@europass/shared';
import { Image, Link, StyleSheet, Text, View } from '@react-pdf/renderer';
import { Fragment, type ReactNode } from 'react';
import { mix, readableOnWhite } from './color';
import type { Entry, SectionView, Skill } from './model';
import {
  EntryLink,
  PAGE_SIDE,
  PAGE_TOP,
  Section,
  type SectionItem,
  type TemplateProps,
} from './parts';

const BAND = '#f3f3f3';
const HAIRLINE = '#c4c4c4';
const QUIET = '#595959';
const LINK = '#0E4194';
const PHOTO = 92;

const LANGUAGE_GROUPS: { title: string; skills: CefrSkill[] }[] = [
  { title: 'Understanding', skills: ['listening', 'reading'] },
  { title: 'Speaking', skills: ['spokenProduction', 'spokenInteraction'] },
  { title: 'Writing', skills: ['writing'] },
];

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    // The band reaches the edges of the paper, so it steps over the page margins.
    marginTop: -PAGE_TOP,
    marginHorizontal: -PAGE_SIDE,
    marginBottom: 6,
    paddingTop: 26,
    paddingBottom: 16,
    paddingHorizontal: PAGE_SIDE,
    backgroundColor: BAND,
  },
  name: { fontSize: 22, fontWeight: 700, lineHeight: 1.2 },
  headline: { fontSize: 11, color: QUIET, marginTop: 1 },
  headerRule: { height: 2, marginTop: 6, marginBottom: 7 },
  facts: { flexDirection: 'row', flexWrap: 'wrap' },
  fact: { maxWidth: '100%', marginBottom: 3, paddingRight: 7, marginRight: 7 },
  divided: { borderRightWidth: 0.75, borderRightColor: '#9a9a9a' },
  photoRing: { marginLeft: 22, padding: 3, borderRadius: PHOTO / 2 + 3, backgroundColor: '#ffffff' },
  photo: { width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2, objectFit: 'cover' },
  headingBox: { marginTop: 14, marginBottom: 6, paddingBottom: 2, borderBottomWidth: 1.5 },
  heading: { fontSize: 10.5, fontWeight: 700, color: '#000000', textTransform: 'uppercase' },
  dot: { position: 'absolute', top: 5, left: -13, width: 5, height: 5, borderRadius: 2.5 },
  when: { fontSize: 9, color: QUIET },
  titleRow: {
    paddingBottom: 2,
    marginBottom: 3,
    borderBottomWidth: 0.75,
    borderBottomColor: HAIRLINE,
  },
  title: { fontSize: 10, fontWeight: 700, textTransform: 'uppercase' },
  note: { fontSize: 9, color: QUIET },
  indent: { marginLeft: 12 },
  strong: { fontWeight: 600 },
  bar: { color: '#9a9a9a' },
  link: { color: LINK, textDecoration: 'underline' },
  row: { flexDirection: 'row' },
  language: {
    width: 110,
    paddingLeft: 6,
    paddingVertical: 3,
    fontWeight: 700,
    textTransform: 'uppercase',
  },
  cell: { flex: 1, paddingVertical: 3, textAlign: 'center' },
  group: { paddingTop: 3, textAlign: 'center', fontSize: 8, textTransform: 'uppercase' },
  groupSkill: { flex: 1, paddingBottom: 3, textAlign: 'center', fontSize: 8, color: QUIET },
  scale: { fontSize: 7.5, fontStyle: 'italic', color: QUIET, marginTop: 4 },
});

/** The look Europass introduced in 2020: a grey band on top and everything below in one column. */
export function NewEuropassTemplate({ view, accent, photo }: TemplateProps) {
  const ink = readableOnWhite(accent);
  const rule = mix(accent, '#ffffff', 0.35);
  const facts = [
    ...view.details.map(({ label, value }) => ({ label, text: value, href: null })),
    ...view.contact,
  ];
  return (
    <>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: ink }]}>{view.name}</Text>
          {view.headline !== '' && <Text style={styles.headline}>{view.headline}</Text>}
          <View style={[styles.headerRule, { backgroundColor: rule }]} />
          <View style={styles.facts}>
            {facts.map(({ label, text, href }, index) => (
              <View
                key={label}
                style={[styles.fact, index < facts.length - 1 ? styles.divided : {}]}
              >
                <Text>
                  <Text style={styles.strong}>{`${label}: `}</Text>
                  {href ? (
                    <Link src={href} style={styles.link}>
                      {text}
                    </Link>
                  ) : (
                    text
                  )}
                </Text>
              </View>
            ))}
          </View>
        </View>
        {photo && (
          <View style={styles.photoRing}>
            <Image src={photo} style={styles.photo} />
          </View>
        )}
      </View>
      {view.sections.map((section) => (
        <Section
          key={section.key}
          heading={
            <View style={[styles.headingBox, { borderBottomColor: rule }]}>
              <View style={[styles.dot, { backgroundColor: rule }]} />
              <Text style={styles.heading}>{section.title}</Text>
            </View>
          }
          items={toItems(section, ink)}
          gap={section.kind === 'entries' ? 9 : 0}
          blockStyle={section.kind === 'entries' ? styles.indent : {}}
        />
      ))}
    </>
  );
}

function toItems(section: SectionView, ink: string): SectionItem[] {
  switch (section.kind) {
    case 'text':
      return [{ key: section.key, body: section.body }];
    case 'skills':
      return [{ key: section.key, body: [skillsLine(section.skills)] }];
    case 'languages':
      return languageItems(section);
    case 'entries':
      return section.entries.map((entry) => ({
        key: entry.id,
        lead: <EntryLead entry={entry} ink={ink} />,
        body: entry.body,
      }));
  }
}

function EntryLead({ entry, ink }: { entry: Entry; ink: string }) {
  const when = [entry.period, entry.place].filter(Boolean);
  return (
    <>
      {when.length > 0 && <Text style={styles.when}>{when.join('   ')}</Text>}
      <View style={styles.titleRow}>
        <Text>
          <Text style={[styles.title, { color: ink }]}>{entry.title}</Text>
          {entry.affiliation !== '' && `  ${entry.affiliation}`}
        </Text>
      </View>
      {entry.notes.length > 0 && (
        <Text style={[styles.note, styles.indent]}>{withBars(entry.notes)}</Text>
      )}
      <EntryLink link={entry.link} style={{ ...styles.link, ...styles.indent, fontSize: 9 }} />
    </>
  );
}

/** Skills follow each other on the line, as in the Europass original, instead of one per row. */
function skillsLine(skills: Skill[]) {
  const suffix = ({ level, details }: Skill) =>
    `${level && ` (${level})`}${details && `: ${details}`}`;
  return {
    kind: 'paragraph' as const,
    text: skills.map((skill) => skill.name + suffix(skill)).join(' | '),
    content: withBars(
      skills.map((skill) => (
        <>
          <Text style={styles.strong}>{skill.name}</Text>
          {suffix(skill)}
        </>
      )),
    ),
  };
}

const withBars = (parts: ReactNode[]) =>
  parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <Text style={styles.bar}>{'  |  '}</Text>}
      {part}
    </Fragment>
  ));

/** One item per table row, so that a long table can continue on a new page. */
function languageItems({
  native,
  foreign,
}: Extract<SectionView, { kind: 'languages' }>): SectionItem[] {
  const items: SectionItem[] = [];
  if (native.length > 0) {
    items.push({
      key: 'native',
      lead: (
        <Text style={{ marginBottom: 4 }}>
          {native.length > 1 ? 'Mother tongues: ' : 'Mother tongue: '}
          <Text style={{ fontWeight: 700, textTransform: 'uppercase' }}>{native.join(', ')}</Text>
        </Text>
      ),
    });
  }
  foreign.forEach(({ id, name, levels }, index) => {
    items.push({
      key: id,
      lead: (
        <>
          {index === 0 && <LanguageTableHead />}
          <View style={[styles.row, index % 2 === 0 ? { backgroundColor: BAND } : {}]}>
            <Text style={styles.language}>{name}</Text>
            {LANGUAGE_GROUPS.flatMap(({ skills }) => skills).map((skill) => (
              <Text key={skill} style={styles.cell}>
                {levels[skill] || '–'}
              </Text>
            ))}
          </View>
          {index === foreign.length - 1 && (
            <Text style={styles.scale}>
              Levels: A1 and A2: Basic user; B1 and B2: Independent user; C1 and C2: Proficient user
            </Text>
          )}
        </>
      ),
    });
  });
  return items;
}

function LanguageTableHead() {
  return (
    <>
      <Text style={{ marginBottom: 2 }}>Other languages:</Text>
      <View
        style={[
          styles.row,
          {
            borderTopWidth: 0.75,
            borderTopColor: HAIRLINE,
            borderBottomWidth: 0.75,
            borderBottomColor: HAIRLINE,
          },
        ]}
      >
        <View style={{ width: 110 }} />
        {LANGUAGE_GROUPS.map(({ title, skills }) => (
          <View key={title} style={{ flex: skills.length }}>
            <Text style={styles.group}>{title}</Text>
            {skills.length > 1 && (
              <View style={styles.row}>
                {skills.map((skill) => (
                  <Text key={skill} style={styles.groupSkill}>
                    {CEFR_SKILL_LABELS[skill]}
                  </Text>
                ))}
              </View>
            )}
          </View>
        ))}
      </View>
    </>
  );
}

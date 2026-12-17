import { CEFR_SKILL_LABELS, CEFR_SKILLS } from '@europass/shared';
import { Image, Link, StyleSheet, Text, View } from '@react-pdf/renderer';
import { readableOnWhite } from './color';
import type { SectionView } from './model';
import { EntryLink, Section, type SectionItem, type TemplateProps } from './parts';

const DATES_WIDTH = 122;
const GAP = 16;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', marginBottom: 14 },
  photo: { width: 84, height: 84, objectFit: 'cover', marginRight: 18 },
  name: { fontSize: 22, fontWeight: 600, lineHeight: 1.2 },
  headline: { fontSize: 11, color: '#4b5563', marginTop: 2 },
  contact: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  contactItem: { flexDirection: 'row', marginRight: 16, marginBottom: 2, maxWidth: '100%' },
  contactLabel: { color: '#6b7280', marginRight: 4 },
  headingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, marginBottom: 6 },
  heading: {
    width: DATES_WIDTH,
    textAlign: 'right',
    fontSize: 9.5,
    fontWeight: 600,
    textTransform: 'uppercase',
    lineHeight: 1.25,
  },
  rule: { flex: 1, marginLeft: GAP, height: 1 },
  row: { flexDirection: 'row' },
  dates: { width: DATES_WIDTH, textAlign: 'right', color: '#4b5563', paddingTop: 1, fontSize: 9 },
  body: { flex: 1, marginLeft: GAP },
  indent: { marginLeft: DATES_WIDTH + GAP },
  title: { fontSize: 10.5, fontWeight: 600 },
  subtitle: { color: '#374151', marginBottom: 1 },
  note: { color: '#4b5563', fontSize: 9 },
  strong: { fontWeight: 600 },
  tableRow: { flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: '#d1d5db' },
  languageCell: { width: 82, paddingVertical: 3, fontWeight: 600 },
  levelCell: { flex: 1, paddingVertical: 3, textAlign: 'center' },
  tableHead: { fontSize: 8, color: '#4b5563', lineHeight: 1.2 },
  scale: { fontSize: 7.5, color: '#6b7280', marginTop: 4 },
});

/** Dates on the left, content on the right: the arrangement Europass made familiar. */
export function ClassicTemplate({ view, accent, photo }: TemplateProps) {
  const ink = readableOnWhite(accent);
  return (
    <>
      <View style={styles.header}>
        {photo && <Image src={photo} style={styles.photo} />}
        <View style={{ flex: 1 }}>
          <Text style={[styles.name, { color: ink }]}>{view.name}</Text>
          {view.headline !== '' && <Text style={styles.headline}>{view.headline}</Text>}
          <View style={styles.contact}>
            {view.contact.map(({ label, text, href }) => (
              <View key={label} style={styles.contactItem}>
                <Text style={styles.contactLabel}>{label}</Text>
                {href ? (
                  <Link src={href} style={{ color: ink, textDecoration: 'none' }}>
                    {text}
                  </Link>
                ) : (
                  <Text>{text}</Text>
                )}
              </View>
            ))}
            {view.details.map(({ label, value }) => (
              <View key={label} style={styles.contactItem}>
                <Text style={styles.contactLabel}>{label}</Text>
                <Text>{value}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
      {view.sections.map((section) => (
        <Section
          key={section.key}
          heading={
            <View style={styles.headingRow}>
              <Text style={[styles.heading, { color: ink }]}>{section.title}</Text>
              <View style={[styles.rule, { backgroundColor: accent }]} />
            </View>
          }
          items={toItems(section, ink)}
          gap={section.kind === 'entries' ? 8 : section.kind === 'skills' ? 2 : 0}
          blockStyle={styles.indent}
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
      return section.skills.map(({ id, name, level, details }) => ({
        key: id,
        lead: (
          <Text style={styles.indent}>
            <Text style={styles.strong}>{name}</Text>
            {level !== '' && ` (${level})`}
            {details !== '' && `: ${details}`}
          </Text>
        ),
      }));
    case 'languages':
      return languageItems(section);
    case 'entries':
      return section.entries.map((entry) => ({
        key: entry.id,
        lead: (
          <View style={styles.row}>
            <Text style={styles.dates}>{entry.period}</Text>
            <View style={styles.body}>
              <Text style={[styles.title, { color: ink }]}>{entry.title}</Text>
              {entry.subtitle !== '' && <Text style={styles.subtitle}>{entry.subtitle}</Text>}
              {entry.notes.map((note) => (
                <Text key={note} style={styles.note}>
                  {note}
                </Text>
              ))}
              <EntryLink
                link={entry.link}
                style={{ color: ink, fontSize: 9, textDecoration: 'none' }}
              />
            </View>
          </View>
        ),
        body: entry.body,
      }));
  }
}

/** The Europass language table, one item per row so that a long one can continue on a new page. */
function languageItems({
  native,
  foreign,
}: Extract<SectionView, { kind: 'languages' }>): SectionItem[] {
  const items: SectionItem[] = [];
  if (native.length > 0) {
    items.push({
      key: 'native',
      lead: (
        <Text style={[styles.indent, { marginBottom: 4 }]}>
          <Text style={styles.strong}>{native.length > 1 ? 'Mother tongues' : 'Mother tongue'}</Text>
          {`: ${native.join(', ')}`}
        </Text>
      ),
    });
  }
  foreign.forEach(({ id, name, levels }, index) => {
    items.push({
      key: id,
      lead: (
        <View style={styles.indent}>
          {index === 0 && (
            <View style={[styles.tableRow, styles.tableHead]}>
              <Text style={styles.languageCell}>Other languages</Text>
              {CEFR_SKILLS.map((skill) => (
                <Text key={skill} style={styles.levelCell}>
                  {CEFR_SKILL_LABELS[skill]}
                </Text>
              ))}
            </View>
          )}
          <View style={styles.tableRow}>
            <Text style={styles.languageCell}>{name}</Text>
            {CEFR_SKILLS.map((skill) => (
              <Text key={skill} style={styles.levelCell}>
                {levels[skill] || '–'}
              </Text>
            ))}
          </View>
          {index === foreign.length - 1 && (
            <Text style={styles.scale}>
              Levels: A1/A2 basic user, B1/B2 independent user, C1/C2 proficient user. Common
              European Framework of Reference for Languages.
            </Text>
          )}
        </View>
      ),
    });
  });
  return items;
}

import { CEFR_SKILL_LABELS, CEFR_SKILLS } from '@europass/shared';
import { Link, StyleSheet, Text, View } from '@react-pdf/renderer';
import { readableOnWhite } from './color';
import type { SectionView } from './model';
import { EntryLink, Section, type SectionItem, type TemplateProps } from './parts';

const styles = StyleSheet.create({
  name: { fontSize: 20, fontWeight: 700, lineHeight: 1.2 },
  headline: { fontSize: 11, marginTop: 2 },
  contact: { marginTop: 5 },
  heading: {
    fontSize: 11.5,
    fontWeight: 700,
    marginTop: 13,
    marginBottom: 5,
    paddingBottom: 2,
    borderBottomWidth: 0.75,
    borderBottomColor: '#6b7280',
  },
  strong: { fontWeight: 600 },
});

/**
 * Applicant tracking systems read a PDF top to bottom as plain text. So: one column, no table, no
 * photo, standard headings, and each fact on a line of its own in the order it should be read.
 */
export function MinimalTemplate({ view, accent }: TemplateProps) {
  const ink = readableOnWhite(accent);
  return (
    <>
      <Text style={[styles.name, { color: ink }]}>{view.name}</Text>
      {view.headline !== '' && <Text style={styles.headline}>{view.headline}</Text>}
      <View style={styles.contact}>
        {view.contact.map(({ label, text, href }) => (
          <Text key={label}>
            {`${label}: `}
            {href ? (
              <Link src={href} style={{ color: '#111827', textDecoration: 'none' }}>
                {text}
              </Link>
            ) : (
              text
            )}
          </Text>
        ))}
        {view.details.map(({ label, value }) => (
          <Text key={label}>{`${label}: ${value}`}</Text>
        ))}
      </View>
      {view.sections.map((section) => (
        <Section
          key={section.key}
          heading={<Text style={[styles.heading, { color: ink }]}>{section.title}</Text>}
          items={toItems(section)}
          gap={section.kind === 'entries' ? 8 : 2}
        />
      ))}
    </>
  );
}

function toItems(section: SectionView): SectionItem[] {
  switch (section.kind) {
    case 'text':
      return [{ key: section.key, body: section.body }];
    case 'skills':
      return section.skills.map(({ id, name, level, details }) => ({
        key: id,
        lead: (
          <Text>
            <Text style={styles.strong}>{name}</Text>
            {level !== '' && ` (${level})`}
            {details !== '' && `: ${details}`}
          </Text>
        ),
      }));
    case 'languages':
      return [
        ...section.native.map((name) => ({
          key: name,
          lead: (
            <Text>
              <Text style={styles.strong}>{name}</Text> (mother tongue)
            </Text>
          ),
        })),
        ...section.foreign.map(({ id, name, levels }) => ({
          key: id,
          lead: (
            <Text>
              <Text style={styles.strong}>{name}</Text>
              {CEFR_SKILLS.some((skill) => levels[skill]) &&
                `: ${CEFR_SKILLS.filter((skill) => levels[skill])
                  .map((skill) => `${CEFR_SKILL_LABELS[skill]} ${levels[skill]}`)
                  .join(', ')}`}
            </Text>
          ),
        })),
      ];
    case 'entries':
      return section.entries.map((entry) => ({
        key: entry.id,
        lead: (
          <>
            <Text style={styles.strong}>{entry.title}</Text>
            {entry.subtitle !== '' && <Text>{entry.subtitle}</Text>}
            {entry.period !== '' && <Text>{entry.period}</Text>}
            {entry.notes.map((note) => (
              <Text key={note}>{note}</Text>
            ))}
            <EntryLink link={entry.link} style={{ color: '#111827', textDecoration: 'none' }} />
          </>
        ),
        body: entry.body,
      }));
  }
}

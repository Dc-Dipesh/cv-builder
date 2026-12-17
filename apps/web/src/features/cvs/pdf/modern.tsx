import { CEFR_SKILL_LABELS, CEFR_SKILLS, type CvSection } from '@europass/shared';
import { Image, Link, StyleSheet, Text, View } from '@react-pdf/renderer';
import { inkOn, mix, readableOnWhite } from './color';
import type { SectionView } from './model';
import { EntryLink, Section, type SectionItem, type TemplateProps } from './parts';

/** Short, scannable facts sit in the side panel. Everything with a story stays in the main column. */
const SIDE_SECTIONS = new Set<CvSection>([
  'technicalSkills',
  'professionalSkills',
  'digitalSkills',
  'languages',
  'hobbies',
]);

export const PANEL_WIDTH = 192;
const PADDING = 20;
const SIDE_GAP = 5;

const styles = StyleSheet.create({
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, width: PANEL_WIDTH },
  columns: { flexDirection: 'row' },
  side: { width: PANEL_WIDTH, paddingHorizontal: PADDING, fontSize: 9 },
  main: { flex: 1, paddingLeft: 24, paddingRight: 34 },
  photo: {
    width: 104,
    height: 104,
    borderRadius: 52,
    objectFit: 'cover',
    marginBottom: 16,
    alignSelf: 'center',
  },
  sideHeading: { fontSize: 10.5, fontWeight: 600, marginTop: 12, marginBottom: 5 },
  name: { fontSize: 25, fontWeight: 700, lineHeight: 1.15 },
  headline: { fontSize: 12, color: '#4b5563', marginTop: 3 },
  heading: { fontSize: 12.5, fontWeight: 600, marginTop: 15, marginBottom: 6 },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { flex: 1, fontSize: 10.5, fontWeight: 600, paddingRight: 10 },
  period: { fontSize: 9, color: '#4b5563', paddingTop: 1.5 },
  subtitle: { color: '#374151', marginBottom: 1.5 },
  note: { fontSize: 9, color: '#4b5563' },
  strong: { fontWeight: 600 },
  level: { flexDirection: 'row', justifyContent: 'space-between' },
});

/** The panel colour runs to the paper's edges on every page, however many the CV needs. */
export function ModernPanel({ accent }: { accent: string }) {
  return <View fixed style={[styles.panel, { backgroundColor: accent }]} />;
}

export function ModernTemplate({ view, accent, photo }: TemplateProps) {
  const onPanel = inkOn(accent);
  const quiet = mix(onPanel, accent, 0.2);
  const ink = readableOnWhite(accent);
  const side = view.sections.filter(({ key }) => SIDE_SECTIONS.has(key));
  const main = view.sections.filter(({ key }) => !SIDE_SECTIONS.has(key));

  return (
    <View style={styles.columns}>
      <View style={[styles.side, { color: onPanel }]}>
        {photo && <Image src={photo} style={styles.photo} />}
        {view.contact.length > 0 && (
          <Section
            heading={<Text style={[styles.sideHeading, { marginTop: 0 }]}>Contact</Text>}
            gap={SIDE_GAP}
            items={view.contact.map(({ label, text, href }) => ({
              key: label,
              lead: (
                <>
                  <Text style={{ color: quiet }}>{label}</Text>
                  {href ? (
                    <Link src={href} style={{ color: onPanel, textDecoration: 'none' }}>
                      {text}
                    </Link>
                  ) : (
                    <Text>{text}</Text>
                  )}
                </>
              ),
            }))}
          />
        )}
        {view.details.length > 0 && (
          <Section
            heading={<Text style={styles.sideHeading}>Personal details</Text>}
            gap={SIDE_GAP}
            items={view.details.map(({ label, value }) => ({
              key: label,
              lead: (
                <>
                  <Text style={{ color: quiet }}>{label}</Text>
                  <Text>{value}</Text>
                </>
              ),
            }))}
          />
        )}
        {side.map((section) => (
          <Section
            key={section.key}
            heading={<Text style={styles.sideHeading}>{section.title}</Text>}
            gap={SIDE_GAP}
            items={toSideItems(section, quiet)}
          />
        ))}
      </View>

      <View style={styles.main}>
        <Text style={[styles.name, { color: ink }]}>{view.name}</Text>
        {view.headline !== '' && <Text style={styles.headline}>{view.headline}</Text>}
        {main.map((section) => (
          <Section
            key={section.key}
            heading={<Text style={[styles.heading, { color: ink }]}>{section.title}</Text>}
            gap={9}
            items={toMainItems(section, ink)}
          />
        ))}
      </View>
    </View>
  );
}

function toMainItems(section: SectionView, ink: string): SectionItem[] {
  if (section.kind === 'text') return [{ key: section.key, body: section.body }];
  if (section.kind !== 'entries') return [];
  return section.entries.map((entry) => ({
    key: entry.id,
    lead: (
      <>
        <View style={styles.entryTop}>
          <Text style={styles.title}>{entry.title}</Text>
          <Text style={styles.period}>{entry.period}</Text>
        </View>
        {entry.subtitle !== '' && <Text style={styles.subtitle}>{entry.subtitle}</Text>}
        {entry.notes.map((note) => (
          <Text key={note} style={styles.note}>
            {note}
          </Text>
        ))}
        <EntryLink link={entry.link} style={{ color: ink, fontSize: 9, textDecoration: 'none' }} />
      </>
    ),
    body: entry.body,
  }));
}

function toSideItems(section: SectionView, quiet: string): SectionItem[] {
  if (section.kind === 'skills') {
    return section.skills.map(({ id, name, level, details }) => ({
      key: id,
      lead: (
        <>
          <Text style={styles.strong}>{name}</Text>
          {level !== '' && <Text style={{ color: quiet }}>{level}</Text>}
          {details !== '' && <Text style={{ color: quiet }}>{details}</Text>}
        </>
      ),
    }));
  }
  if (section.kind !== 'languages') return [];
  return [
    ...section.native.map((name) => ({
      key: name,
      lead: (
        <>
          <Text style={styles.strong}>{name}</Text>
          <Text style={{ color: quiet }}>Mother tongue</Text>
        </>
      ),
    })),
    ...section.foreign.map(({ id, name, levels }) => ({
      key: id,
      lead: (
        <>
          <Text style={styles.strong}>{name}</Text>
          {CEFR_SKILLS.filter((skill) => levels[skill]).map((skill) => (
            <View key={skill} style={styles.level}>
              <Text style={{ color: quiet }}>{CEFR_SKILL_LABELS[skill]}</Text>
              <Text>{levels[skill]}</Text>
            </View>
          ))}
        </>
      ),
    })),
  ];
}

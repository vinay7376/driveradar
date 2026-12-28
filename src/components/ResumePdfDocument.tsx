import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { MasterProfile, ProjectItem } from '@/lib/types';

export interface ResumePdfProps {
  profile: MasterProfile;
  targetRole: string;
  targetCompany: string;
  summary: string;
  prioritizedSkills: string[];
  projects: ProjectItem[];
}

const styles = StyleSheet.create({
  page: {
    padding: 34,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.4,
    color: '#0f172a',
  },
  header: {
    borderBottomWidth: 1.2,
    borderBottomColor: '#0f766e',
    paddingBottom: 8,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  name: {
    fontSize: 17,
    fontFamily: 'Helvetica-Bold',
    color: '#0f172a',
    marginBottom: 2,
  },
  sub: {
    fontSize: 9,
    color: '#475569',
  },
  contactRight: {
    textAlign: 'right',
    fontSize: 8.5,
    color: '#334155',
  },
  section: {
    marginBottom: 11,
  },
  sectionTitle: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: '#0f766e',
    borderBottomWidth: 0.6,
    borderBottomColor: '#cbd5e1',
    paddingBottom: 2,
    marginBottom: 5,
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  projectName: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 9.5,
  },
  projectStack: {
    fontSize: 8.2,
    color: '#475569',
  },
  bulletRow: {
    flexDirection: 'row',
    marginBottom: 2,
    paddingLeft: 4,
  },
  bulletDot: {
    width: 9,
  },
  bulletText: {
    flex: 1,
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 34,
    right: 34,
    borderTopWidth: 0.5,
    borderTopColor: '#e2e8f0',
    paddingTop: 5,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 7.5,
    color: '#64748b',
  },
});

export function ResumePdfDocument({
  profile,
  targetRole,
  targetCompany,
  summary,
  prioritizedSkills,
  projects,
}: ResumePdfProps) {
  return (
    <Document
      title={`${profile.name} — ${targetRole} (${targetCompany})`}
      author={profile.name}
      subject={`ATS-friendly tailored resume for ${targetRole} at ${targetCompany}`}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.sub}>
              {profile.college} · Batch {profile.batch} · CGPA {profile.cgpa}
            </Text>
          </View>
          <View style={styles.contactRight}>
            <Text>{profile.email} · {profile.phone}</Text>
            <Text>{profile.github}</Text>
            <Text>{profile.linkedin}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Summary — {targetRole}</Text>
          <Text>{summary}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Technical Skills (JD-Prioritized)</Text>
          <Text>{prioritizedSkills.join('  ·  ')}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Selected Projects (Verified)</Text>
          {projects.map((proj) => (
            <View key={proj.id} style={{ marginBottom: 7 }}>
              <View style={styles.projectHeader}>
                <Text style={styles.projectName}>{proj.name}</Text>
                <Text style={styles.projectStack}>{proj.stack.join(', ')}</Text>
              </View>
              {proj.bullets.map((b, i) => (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{b}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Education & Availability</Text>
          <Text>
            {profile.college} — Graduation Batch {profile.batch} (CGPA: {profile.cgpa})
          </Text>
          <Text style={styles.sub}>
            Location: {profile.city} · Availability: {profile.notice}
          </Text>
        </View>

        <View style={styles.footer} fixed>
          <Text>Single-column · 100% ATS-parseable selectable text</Text>
          <Text>Tailored truthfully for {targetCompany} via DriveRadar</Text>
        </View>
      </Page>
    </Document>
  );
}

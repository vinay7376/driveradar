import { eq } from 'drizzle-orm';
import { getDb } from '../index';
import { candidateProfiles, candidateProjects, users } from '../schema';
import type { MasterProfile, ProjectItem } from '@/lib/types';

export type ProfileInsert = typeof candidateProfiles.$inferInsert;
export type ProfileRow = typeof candidateProfiles.$inferSelect;
export type ProjectRow = typeof candidateProjects.$inferSelect;

export function parseNumericCgpa(cgpaDisplay: string): number | null {
  const match = cgpaDisplay.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return null;
  const val = Number(match[1]);
  if (!Number.isFinite(val) || val < 0 || val > 10) return null;
  return val;
}

export function profileToDbInsert(userId: string, profile: MasterProfile): ProfileInsert {
  return {
    userId,
    phone: profile.phone,
    city: profile.city,
    college: profile.college,
    batch: profile.batch,
    cgpaDisplay: profile.cgpa,
    cgpaNumeric: parseNumericCgpa(profile.cgpa),
    github: profile.github,
    linkedin: profile.linkedin,
    portfolio: profile.portfolio ?? '',
    expectedCtc: profile.expectedCtc,
    notice: profile.notice,
    skills: profile.skills,
    updatedAt: new Date(),
  };
}

export function dbRowsToMasterProfile(
  displayName: string,
  email: string,
  profileRow: ProfileRow,
  projectRows: ProjectRow[]
): MasterProfile {
  const projects: ProjectItem[] = projectRows.map((p) => ({
    id: p.id,
    name: p.name,
    stack: p.stack,
    bullets: p.bullets,
    repoUrl: p.repoUrl ?? undefined,
  }));

  return {
    name: displayName,
    email,
    phone: profileRow.phone,
    city: profileRow.city,
    college: profileRow.college,
    batch: profileRow.batch,
    cgpa: profileRow.cgpaDisplay,
    github: profileRow.github,
    linkedin: profileRow.linkedin,
    portfolio: profileRow.portfolio || undefined,
    expectedCtc: profileRow.expectedCtc,
    notice: profileRow.notice,
    skills: profileRow.skills,
    projects,
  };
}

export async function getUserMasterProfile(userId: string): Promise<MasterProfile | null> {
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user) return null;

  const [profileRow] = await db
    .select()
    .from(candidateProfiles)
    .where(eq(candidateProfiles.userId, userId));
  if (!profileRow) return null;

  const projectRows = await db
    .select()
    .from(candidateProjects)
    .where(eq(candidateProjects.userId, userId));

  return dbRowsToMasterProfile(user.displayName, user.email, profileRow, projectRows);
}

export async function upsertUserProfile(userId: string, profile: MasterProfile): Promise<void> {
  const db = getDb();
  const values = profileToDbInsert(userId, profile);
  await db
    .insert(candidateProfiles)
    .values(values)
    .onConflictDoUpdate({
      target: candidateProfiles.userId,
      set: {
        phone: values.phone,
        city: values.city,
        college: values.college,
        batch: values.batch,
        cgpaDisplay: values.cgpaDisplay,
        cgpaNumeric: values.cgpaNumeric,
        github: values.github,
        linkedin: values.linkedin,
        portfolio: values.portfolio,
        expectedCtc: values.expectedCtc,
        notice: values.notice,
        skills: values.skills,
        updatedAt: new Date(),
      },
    });
}

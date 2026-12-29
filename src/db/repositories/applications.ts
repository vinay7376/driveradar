import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../index';
import { applications, type TimelineEventRow } from '../schema';
import type { TrackerEntry, TrackerStatus } from '@/lib/types';

export type ApplicationInsert = typeof applications.$inferInsert;
export type ApplicationRow = typeof applications.$inferSelect;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function trackerEntryToApplicationInsert(
  userId: string,
  entry: TrackerEntry
): ApplicationInsert {
  const safeOpportunityId = UUID_RE.test(entry.jobId) ? entry.jobId : null;
  const timeline: TimelineEventRow[] =
    entry.timeline && entry.timeline.length > 0
      ? entry.timeline
      : [{ status: entry.status, date: entry.date }];

  return {
    userId,
    opportunityId: safeOpportunityId,
    company: entry.company,
    role: entry.role,
    status: entry.status,
    appliedDate: entry.date,
    matchScore: entry.matchScore,
    selectedProjectIds: entry.selectedProjectIds,
    channel: entry.channel,
    jdSnapshot: entry.jdSnapshot,
    emailSnapshot: entry.emailSnapshot,
    resumeSummarySnapshot: entry.resumeSummarySnapshot,
    notes: entry.notes ?? '',
    timeline,
  };
}

export function applicationRowToTrackerEntry(row: ApplicationRow): TrackerEntry {
  return {
    id: row.id,
    jobId: row.opportunityId ?? row.id,
    company: row.company,
    role: row.role,
    status: row.status,
    date: row.appliedDate,
    matchScore: row.matchScore,
    selectedProjectIds: row.selectedProjectIds,
    channel: row.channel,
    jdSnapshot: row.jdSnapshot,
    emailSnapshot: row.emailSnapshot,
    resumeSummarySnapshot: row.resumeSummarySnapshot,
    notes: row.notes || undefined,
    timeline: row.timeline,
  };
}

export function appendTimelineEvent(
  existing: TimelineEventRow[],
  status: TrackerStatus,
  date: string,
  note?: string
): TimelineEventRow[] {
  const next: TimelineEventRow = note ? { status, date, note } : { status, date };
  return [...existing, next];
}

export async function listUserApplications(userId: string): Promise<TrackerEntry[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(applications)
    .where(eq(applications.userId, userId))
    .orderBy(desc(applications.updatedAt));
  return rows.map(applicationRowToTrackerEntry);
}

export async function createUserApplication(
  userId: string,
  entry: TrackerEntry
): Promise<TrackerEntry> {
  const db = getDb();
  const values = trackerEntryToApplicationInsert(userId, entry);
  const [inserted] = await db.insert(applications).values(values).returning();
  return applicationRowToTrackerEntry(inserted);
}

export async function updateUserApplication(
  userId: string,
  applicationId: string,
  patch: { status?: TrackerStatus; notes?: string; timelineNote?: string }
): Promise<TrackerEntry | null> {
  const db = getDb();
  const [existing] = await db
    .select()
    .from(applications)
    .where(and(eq(applications.id, applicationId), eq(applications.userId, userId)));
  if (!existing) return null;

  const today = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const nextTimeline =
    patch.status && patch.status !== existing.status
      ? appendTimelineEvent(existing.timeline, patch.status, today, patch.timelineNote)
      : existing.timeline;

  const [updated] = await db
    .update(applications)
    .set({
      status: patch.status ?? existing.status,
      notes: patch.notes ?? existing.notes,
      timeline: nextTimeline,
      updatedAt: new Date(),
    })
    .where(and(eq(applications.id, applicationId), eq(applications.userId, userId)))
    .returning();

  return updated ? applicationRowToTrackerEntry(updated) : null;
}

export async function deleteUserApplication(
  userId: string,
  applicationId: string
): Promise<boolean> {
  const db = getDb();
  const deleted = await db
    .delete(applications)
    .where(and(eq(applications.id, applicationId), eq(applications.userId, userId)))
    .returning({ id: applications.id });
  return deleted.length > 0;
}

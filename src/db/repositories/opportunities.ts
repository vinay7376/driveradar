import { and, count, desc, eq, ilike, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../index';
import { opportunities } from '../schema';
import { cleanJobDescription } from '@/lib/ats-fetchers';
import type { JobCategory, JobOpportunity } from '@/lib/types';

export type OpportunityInsert = typeof opportunities.$inferInsert;
export type OpportunityRow = typeof opportunities.$inferSelect;

export function jobToOpportunityInsert(job: JobOpportunity): OpportunityInsert {
  const externalKey = job.externalKey?.trim() || `local:${job.id}`;
  return {
    externalKey,
    company: job.company,
    role: job.role,
    category: job.category,
    source: job.source,
    applyUrl: job.applyUrl || null,
    batch: job.batch,
    minCgpa: job.minCgpa ?? null,
    eligibleBranches: job.eligibleBranches ?? [],
    employmentType: job.employmentType ?? null,
    city: job.city,
    workMode: job.workMode,
    ctc: job.ctc,
    teamSize: job.teamSize ?? null,
    stage: job.stage ?? null,
    venue: job.venue ?? null,
    driveDate: job.driveDate ?? null,
    docs: job.docs ?? null,
    founderEmail: job.founderEmail ?? null,
    isTech: job.isTech,
    skills: job.skills,
    description: job.description,
    isExpired: false,
    lastCheckedAt: new Date(),
  };
}

export function formatRelativeAge(date: Date, now: Date = new Date()): string {
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function opportunityRowToJob(
  row: OpportunityRow,
  voteCounts = { active: 0, oa: 0, bpo: 0, closed: 0 },
  opts: { includeFounderEmail?: boolean } = {}
): JobOpportunity {
  return {
    id: row.id,
    externalKey: row.externalKey ?? undefined,
    company: row.company,
    role: row.role,
    category: row.category,
    source: row.source,
    applyUrl: row.applyUrl ?? undefined,
    batch: row.batch,
    minCgpa: row.minCgpa ?? undefined,
    eligibleBranches: row.eligibleBranches.length > 0 ? row.eligibleBranches : undefined,
    employmentType: row.employmentType ?? undefined,
    city: row.city,
    workMode: row.workMode,
    ctc: row.ctc,
    postedAgo: formatRelativeAge(row.createdAt),
    postedAt: row.createdAt.toISOString(),
    teamSize: row.teamSize ?? undefined,
    stage: row.stage ?? undefined,
    venue: row.venue ?? undefined,
    driveDate: row.driveDate ?? undefined,
    docs: row.docs ?? undefined,
    founderEmail: opts.includeFounderEmail ? (row.founderEmail ?? undefined) : undefined,
    isTech: row.isTech,
    skills: row.skills,
    description: cleanJobDescription(row.description),
    votes: voteCounts,
  };
}

export interface OpportunityQueryOptions {
  category?: JobCategory;
  city?: string;
  batch?: string;
  techOnly?: boolean;
  limit?: number;
  offset?: number;
  includeFounderEmail?: boolean;
}

export async function queryActiveOpportunities(
  opts: OpportunityQueryOptions = {}
): Promise<{ items: JobOpportunity[]; total: number }> {
  const db = getDb();
  const safeLimit = Math.max(1, Math.min(opts.limit ?? 20, 500));
  const safeOffset = Math.max(0, opts.offset ?? 0);

  const conditions: SQL[] = [eq(opportunities.isExpired, false)];
  if (opts.techOnly !== false) {
    conditions.push(eq(opportunities.isTech, true));
  }
  if (opts.category) {
    conditions.push(eq(opportunities.category, opts.category));
  }
  if (opts.city) {
    conditions.push(ilike(opportunities.city, opts.city));
  }
  if (opts.batch) {
    conditions.push(sql`${opportunities.batch} @> ${JSON.stringify([opts.batch])}::jsonb`);
  }

  const whereClause = and(...conditions);

  const [rows, [totalRow]] = await Promise.all([
    db
      .select()
      .from(opportunities)
      .where(whereClause)
      .orderBy(desc(opportunities.createdAt))
      .limit(safeLimit)
      .offset(safeOffset),
    db.select({ value: count() }).from(opportunities).where(whereClause),
  ]);

  return {
    items: rows.map((row) =>
      opportunityRowToJob(row, undefined, { includeFounderEmail: opts.includeFounderEmail })
    ),
    total: Number(totalRow?.value ?? 0),
  };
}

export async function listActiveOpportunities(limit = 100): Promise<JobOpportunity[]> {
  const { items } = await queryActiveOpportunities({
    limit,
    offset: 0,
    techOnly: false,
    includeFounderEmail: false,
  });
  return items;
}

const UPSERT_BATCH_SIZE = 100;

export async function upsertOpportunities(jobs: JobOpportunity[]): Promise<number> {
  if (jobs.length === 0) return 0;

  // Deduplicate by externalKey so Postgres never hits "cannot affect row a second time"
  const deduped = new Map<string, OpportunityInsert>();
  for (const job of jobs) {
    const values = jobToOpportunityInsert(job);
    const key = values.externalKey ?? `local:${job.id}`;
    deduped.set(key, { ...values, externalKey: key });
  }

  const rows = Array.from(deduped.values());
  const db = getDb();
  const now = new Date();

  for (let i = 0; i < rows.length; i += UPSERT_BATCH_SIZE) {
    const chunk = rows.slice(i, i + UPSERT_BATCH_SIZE);
    await db
      .insert(opportunities)
      .values(chunk)
      .onConflictDoUpdate({
        target: opportunities.externalKey,
        set: {
          role: sql`excluded.role`,
          applyUrl: sql`excluded.apply_url`,
          ctc: sql`excluded.ctc`,
          skills: sql`excluded.skills`,
          description: sql`excluded.description`,
          isExpired: false,
          lastCheckedAt: now,
          updatedAt: now,
        },
      });
  }

  return rows.length;
}

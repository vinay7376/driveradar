import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['student', 'founder', 'tpo', 'admin']);
export const jobCategoryEnum = pgEnum('job_category', ['startup', 'walkin', 'campus', 'mnc']);
export const workModeEnum = pgEnum('work_mode', ['Remote', 'Hybrid', 'On-Site']);
export const employmentTypeEnum = pgEnum('employment_type', ['internship', 'fulltime']);
export const voteKindEnum = pgEnum('vote_kind', ['active', 'oa', 'bpo', 'closed']);
export const trackerStatusEnum = pgEnum('tracker_status', [
  'saved',
  'applied',
  'oa',
  'interview',
  'offer',
  'rejected',
  'ghosted',
]);

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: userRoleEnum('role').notNull().default('student'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const candidateProfiles = pgTable(
  'candidate_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    phone: text('phone').notNull().default(''),
    city: text('city').notNull().default(''),
    college: text('college').notNull().default(''),
    branch: text('branch').notNull().default('CSE'),
    batch: text('batch').notNull().default('2026'),
    cgpaDisplay: text('cgpa_display').notNull().default(''),
    cgpaNumeric: real('cgpa_numeric'),
    github: text('github').notNull().default(''),
    linkedin: text('linkedin').notNull().default(''),
    portfolio: text('portfolio').notNull().default(''),
    expectedCtc: text('expected_ctc').notNull().default(''),
    notice: text('notice').notNull().default(''),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      'candidate_profiles_cgpa_range',
      sql`${t.cgpaNumeric} IS NULL OR (${t.cgpaNumeric} >= 0 AND ${t.cgpaNumeric} <= 10)`
    ),
  ]
);

export const candidateProjects = pgTable(
  'candidate_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    stack: jsonb('stack').$type<string[]>().notNull().default([]),
    bullets: jsonb('bullets').$type<string[]>().notNull().default([]),
    repoUrl: text('repo_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('candidate_projects_user_idx').on(t.userId)]
);

export const resumeDocuments = pgTable(
  'resume_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    fileName: text('file_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    storageKey: text('storage_key').notNull(),
    sha256: text('sha256').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('resume_documents_user_created_idx').on(t.userId, t.createdAt.desc()),
    check('resume_documents_size_bounds', sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 5242880`),
  ]
);

export const opportunities = pgTable(
  'opportunities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    externalKey: text('external_key').unique(),
    submittedByUserId: uuid('submitted_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    company: text('company').notNull(),
    role: text('role').notNull(),
    category: jobCategoryEnum('category').notNull(),
    source: text('source').notNull(),
    applyUrl: text('apply_url'),
    batch: jsonb('batch').$type<string[]>().notNull().default([]),
    minCgpa: real('min_cgpa'),
    eligibleBranches: jsonb('eligible_branches').$type<string[]>().notNull().default([]),
    employmentType: employmentTypeEnum('employment_type'),
    city: text('city').notNull(),
    workMode: workModeEnum('work_mode').notNull().default('On-Site'),
    ctc: text('ctc').notNull().default(''),
    teamSize: text('team_size'),
    stage: text('stage'),
    venue: text('venue'),
    driveDate: text('drive_date'),
    docs: text('docs'),
    founderEmail: text('founder_email'),
    isTech: boolean('is_tech').notNull().default(true),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    description: text('description').notNull(),
    isExpired: boolean('is_expired').notNull().default(false),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('opportunities_cat_city_idx').on(t.category, t.city),
    index('opportunities_active_created_idx')
      .on(t.createdAt.desc())
      .where(sql`${t.isExpired} = false`),
    index('opportunities_active_tech_cat_city_idx')
      .on(t.category, t.city, t.createdAt.desc())
      .where(sql`${t.isExpired} = false AND ${t.isTech} = true`),
    index('opportunities_submitted_by_idx')
      .on(t.submittedByUserId)
      .where(sql`${t.submittedByUserId} IS NOT NULL`),
    check(
      'opportunities_min_cgpa_range',
      sql`${t.minCgpa} IS NULL OR (${t.minCgpa} >= 0 AND ${t.minCgpa} <= 10)`
    ),
  ]
);

export const opportunityVotes = pgTable(
  'opportunity_votes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    opportunityId: uuid('opportunity_id')
      .notNull()
      .references(() => opportunities.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: voteKindEnum('kind').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('opportunity_votes_unique_idx').on(t.opportunityId, t.userId, t.kind),
    index('opportunity_votes_user_idx').on(t.userId),
  ]
);

export interface TimelineEventRow {
  status: 'saved' | 'applied' | 'oa' | 'interview' | 'offer' | 'rejected' | 'ghosted';
  date: string;
  note?: string;
}

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    opportunityId: uuid('opportunity_id').references(() => opportunities.id, {
      onDelete: 'set null',
    }),
    company: text('company').notNull(),
    role: text('role').notNull(),
    status: trackerStatusEnum('status').notNull().default('saved'),
    appliedDate: text('applied_date').notNull(),
    matchScore: integer('match_score').notNull().default(0),
    selectedProjectIds: jsonb('selected_project_ids').$type<string[]>().notNull().default([]),
    channel: text('channel').notNull(),
    jdSnapshot: text('jd_snapshot').notNull(),
    emailSnapshot: text('email_snapshot').notNull().default(''),
    resumeSummarySnapshot: text('resume_summary_snapshot').notNull().default(''),
    notes: text('notes').notNull().default(''),
    timeline: jsonb('timeline').$type<TimelineEventRow[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('applications_user_opp_idx').on(t.userId, t.opportunityId),
    index('applications_user_status_idx').on(t.userId, t.status),
    index('applications_user_updated_idx').on(t.userId, t.updatedAt.desc()),
    index('applications_opp_id_idx')
      .on(t.opportunityId)
      .where(sql`${t.opportunityId} IS NOT NULL`),
    check('applications_match_score_range', sql`${t.matchScore} >= 0 AND ${t.matchScore} <= 100`),
  ]
);

export const prepChecklistItems = pgTable(
  'prep_checklist_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    done: boolean('done').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('prep_checklist_user_idx').on(t.userId)]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('audit_logs_actor_idx').on(t.actorUserId, t.createdAt)]
);

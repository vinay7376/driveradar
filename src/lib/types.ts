import { z } from 'zod';

export const JobCategorySchema = z.enum(['startup', 'walkin', 'campus', 'mnc']);
export type JobCategory = z.infer<typeof JobCategorySchema>;

export const WorkModeSchema = z.enum(['Remote', 'Hybrid', 'On-Site']);
export type WorkMode = z.infer<typeof WorkModeSchema>;

export const TrackerStatusSchema = z.enum(['saved', 'applied', 'oa', 'interview', 'offer', 'rejected', 'ghosted']);
export type TrackerStatus = z.infer<typeof TrackerStatusSchema>;

export const VoteKindSchema = z.enum(['active', 'oa', 'bpo', 'closed']);
export type VoteKind = z.infer<typeof VoteKindSchema>;

export const ProjectItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  stack: z.array(z.string().min(1)),
  bullets: z.array(z.string().min(1)),
  repoUrl: z.string().optional(),
});
export type ProjectItem = z.infer<typeof ProjectItemSchema>;

export const MasterProfileSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(5),
  city: z.string().min(1),
  college: z.string().min(1),
  batch: z.string().min(4),
  cgpa: z.string().min(1),
  github: z.string(),
  linkedin: z.string(),
  portfolio: z.string().optional(),
  expectedCtc: z.string(),
  notice: z.string(),
  skills: z.array(z.string().min(1)),
  projects: z.array(ProjectItemSchema),
});
export type MasterProfile = z.infer<typeof MasterProfileSchema>;

export const JobVotesSchema = z.object({
  active: z.number().int().min(0),
  oa: z.number().int().min(0),
  bpo: z.number().int().min(0),
  closed: z.number().int().min(0),
});
export type JobVotes = z.infer<typeof JobVotesSchema>;

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SafeHttpUrlSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isSafeHttpUrl(val), 'URL must start with https:// or http://');

export const JobOpportunitySchema = z.object({
  id: z.string().min(1),
  externalKey: z.string().optional(),
  company: z.string().min(1),
  role: z.string().min(1),
  category: JobCategorySchema,
  source: z.string().min(1),
  applyUrl: SafeHttpUrlSchema.optional(),
  batch: z.array(z.string()),
  minCgpa: z.number().min(0).max(10).optional(),
  eligibleBranches: z.array(z.string()).optional(),
  employmentType: z.enum(['internship', 'fulltime']).optional(),
  city: z.string().min(1),
  workMode: WorkModeSchema,
  ctc: z.string(),
  postedAgo: z.string(),
  postedAt: z.string().optional(),
  teamSize: z.string().optional(),
  stage: z.string().optional(),
  venue: z.string().optional(),
  driveDate: z.string().optional(),
  docs: z.string().optional(),
  founderEmail: z.string().optional(),
  isTech: z.boolean(),
  skills: z.array(z.string()),
  description: z.string(),
  votes: JobVotesSchema,
});
export type JobOpportunity = z.infer<typeof JobOpportunitySchema>;

export const TrackerTimelineEventSchema = z.object({
  status: TrackerStatusSchema,
  date: z.string(),
  note: z.string().optional(),
});
export type TrackerTimelineEvent = z.infer<typeof TrackerTimelineEventSchema>;

export const TrackerEntrySchema = z.object({
  id: z.string().min(1),
  jobId: z.string().min(1),
  company: z.string().min(1),
  role: z.string().min(1),
  status: TrackerStatusSchema,
  date: z.string(),
  matchScore: z.number().min(0).max(100),
  selectedProjectIds: z.array(z.string()),
  channel: z.string(),
  jdSnapshot: z.string(),
  emailSnapshot: z.string(),
  resumeSummarySnapshot: z.string(),
  notes: z.string().optional(),
  timeline: z.array(TrackerTimelineEventSchema).optional(),
});
export type TrackerEntry = z.infer<typeof TrackerEntrySchema>;

export const PrepItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  done: z.boolean(),
});
export type PrepItem = z.infer<typeof PrepItemSchema>;

export interface CityHub {
  city: string;
  x: number;
  y: number;
  roles: number;
  walkins: number;
  startups: number;
  avgCtc: string;
  topSkills: string[];
}

export interface AppState {
  profile: MasterProfile;
  jobs: JobOpportunity[];
  tracker: TrackerEntry[];
  checklist: PrepItem[];
  userVotes: Record<string, VoteKind>;
}

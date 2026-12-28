import { z } from 'zod';
import { JobOpportunitySchema, SafeHttpUrlSchema, type JobOpportunity } from './types';

export const FounderPostInputSchema = z.object({
  company: z.string().trim().min(2, 'Company name is required.').max(80),
  role: z.string().trim().min(3, 'Role title is required.').max(100),
  postType: z.enum(['startup', 'walkin', 'campus']),
  city: z.string().trim().min(2),
  workMode: z.enum(['Remote', 'Hybrid', 'On-Site']),
  ctc: z.string().trim().min(2, 'Provide stipend or CTC range.'),
  batches: z.array(z.string()).min(1, 'Select at least one eligible batch.'),
  skillsText: z.string().trim().min(2, 'List at least one required skill.'),
  contactEmail: z.string().email('Enter a valid founder/HR email.'),
  applyUrl: SafeHttpUrlSchema.optional(),
  teamSize: z.string().trim().optional(),
  stage: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  driveDate: z.string().trim().optional(),
  docs: z.string().trim().optional(),
  description: z.string().trim().min(15, 'Add a short role description (min 15 chars).').max(4000),
});
export type FounderPostInput = z.infer<typeof FounderPostInputSchema>;

const NON_TECH_PATTERNS = /\b(bpo|voice process|telecaller|telesales|international chat|cold calling|customer support executive)\b/i;

export function buildJobFromFounderPost(input: FounderPostInput, nowId?: string): JobOpportunity {
  const parsed = FounderPostInputSchema.parse(input);
  const combined = `${parsed.role} ${parsed.description}`;
  const isTrap = NON_TECH_PATTERNS.test(combined);

  const skills = Array.from(
    new Set(
      parsed.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 12);

  const job: JobOpportunity = {
    id: nowId ?? `fp_${Date.now()}`,
    company: parsed.company,
    role: parsed.role,
    category: parsed.postType,
    source: parsed.postType === 'walkin' ? 'Verified Walk-In' : 'Founder Quick-Post',
    applyUrl: parsed.applyUrl || undefined,
    batch: parsed.batches,
    city: parsed.city,
    workMode: parsed.workMode,
    ctc: parsed.ctc,
    postedAgo: 'Just now',
    postedAt: new Date().toISOString(),
    teamSize: parsed.postType === 'startup' ? parsed.teamSize || 'Early team' : undefined,
    stage: parsed.postType === 'startup' ? parsed.stage || 'Early-Stage' : undefined,
    venue: parsed.postType === 'walkin' ? parsed.venue || parsed.city : undefined,
    driveDate: parsed.postType === 'walkin' ? parsed.driveDate || 'Confirm in description' : undefined,
    docs: parsed.postType === 'walkin' ? parsed.docs || 'Printed Resume, College ID, Govt ID' : undefined,
    founderEmail: parsed.contactEmail,
    isTech: !isTrap,
    skills: skills.length > 0 ? skills : ['DSA'],
    description: parsed.description,
    votes: { active: 1, oa: 0, bpo: isTrap ? 1 : 0, closed: 0 },
  };

  return JobOpportunitySchema.parse(job);
}

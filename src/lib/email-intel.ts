import { z } from 'zod';
import { isSafeHttpUrl, type TrackerStatus } from './types';

export const EmailCategorySchema = z.enum([
  'oa_invite',
  'interview_invite',
  'offer',
  'rejection',
  'drive_announcement',
  'general',
]);
export type EmailCategory = z.infer<typeof EmailCategorySchema>;

export const EmailIntelInputSchema = z.object({
  subject: z.string().max(300).default(''),
  from: z.string().max(200).default(''),
  body: z.string().min(10, 'Paste at least 10 characters of the email body.').max(15000),
});
export type EmailIntelInput = z.infer<typeof EmailIntelInputSchema>;

export interface EmailIntelResult {
  category: EmailCategory;
  confidence: 'high' | 'medium' | 'low';
  suggestedTrackerStatus: TrackerStatus;
  company: string | null;
  role: string | null;
  deadline: string | null;
  actionLinks: string[];
  summary: string;
  draftReply: string | null;
}

const OA_RE =
  /\b(online assessment|coding test|coding challenge|hackerrank|hackerearth|codility|codesignal|mettl|shl test|aptitude test|\boa\b|assessment link)\b/i;
const INTERVIEW_RE =
  /\b(interview invite|technical interview|schedule.{0,20}interview|google meet|zoom meeting|microsoft teams|interview round|hr round|panel round|shortlisted for.{0,20}interview)\b/i;
const OFFER_RE =
  /\b(offer letter|pleased to offer|congratulations.{0,30}offer|selected for the role|welcome to the team|formal offer)\b/i;
const REJECTION_RE =
  /\b(regret to inform|unfortunately.{0,35}(not|unable)|not moving forward|decided to proceed with other|other candidates|application was not selected)\b/i;
const DRIVE_RE =
  /\b(walk-?in drive|campus drive|off-?campus|hiring drive|recruitment drive|registration link|apply before|we are hiring)\b/i;

const DEADLINE_RE =
  /\b(?:deadline|due|before|by|expires?\s+on|scheduled\s+(?:for|on)|last date|on)\s*[:\-]?\s*((?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?(?:\s+\d{2,4})?|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|tomorrow|today)(?:[,\s]+(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:AM|PM)(?:\s*IST)?)?)/i;

const URL_RE = /https?:\/\/[^\s<>()"'\]]+/gi;

const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'proton.me',
  'protonmail.com',
]);

function inferCompany(from: string, subject: string): string | null {
  const emailMatch = from.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  if (emailMatch) {
    const domain = emailMatch[1].toLowerCase();
    if (!FREE_EMAIL_DOMAINS.has(domain)) {
      const root = domain.split('.').slice(-2, -1)[0] ?? domain.split('.')[0];
      if (root && root.length >= 2 && root !== 'no-reply' && root !== 'noreply') {
        return root.charAt(0).toUpperCase() + root.slice(1);
      }
    }
  }
  const subjMatch = subject.match(/\b(?:at|from|with|—|-|\|)\s+([A-Z][A-Za-z0-9&.\s]{1,28}?)(?:\s*[-|—]|$)/);
  if (subjMatch?.[1]) {
    const candidate = subjMatch[1].trim();
    if (candidate.length >= 2 && !/^(your|the|re|fwd)$/i.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

function inferRole(subject: string, body: string): string | null {
  const combined = `${subject}\n${body.slice(0, 600)}`;
  const match = combined.match(
    /\b((?:junior|associate|software|backend|frontend|full[\s-]?stack|sde|data|ml|devops|qa|product)\s+(?:engineer|developer|intern|trainee|analyst)(?:\s+intern)?)\b/i
  );
  return match?.[1]?.trim() ?? null;
}

function extractSafeLinks(text: string): string[] {
  const raw = text.match(URL_RE) ?? [];
  const seen = new Set<string>();
  const safe: string[] = [];
  for (const url of raw) {
    const cleaned = url.replace(/[.,;:!?)]+$/, '');
    if (!isSafeHttpUrl(cleaned) || seen.has(cleaned)) continue;
    seen.add(cleaned);
    safe.push(cleaned);
    if (safe.length >= 5) break;
  }
  return safe;
}

function buildDraftReply(
  category: EmailCategory,
  company: string | null,
  role: string | null
): string | null {
  const target = company ? `the ${company} team` : 'the hiring team';
  const roleLabel = role ?? 'this role';

  if (category === 'interview_invite') {
    return `Hi ${target},\n\nThank you for shortlisting me for ${roleLabel}. I would be glad to confirm my availability for the proposed interview slot. Please let me know if any additional documents or setup are needed ahead of our conversation.\n\nBest regards,`;
  }
  if (category === 'offer') {
    return `Hi ${target},\n\nThank you very much for extending the offer for ${roleLabel}. I am excited about the opportunity and will carefully review the details and revert promptly with my confirmation.\n\nWarm regards,`;
  }
  if (category === 'oa_invite') {
    return `Hi ${target},\n\nThank you for sharing the assessment link for ${roleLabel}. I have noted the deadline and will complete it on time. Please let me know if I should keep any specific guidelines in mind.\n\nBest regards,`;
  }
  return null;
}

/**
 * Deterministic, zero-secret hiring email classifier & extractor.
 * Never auto-sends emails — always returns structured metadata + optional draft for user approval.
 */
export function analyzeHiringEmail(input: EmailIntelInput): EmailIntelResult {
  const parsed = EmailIntelInputSchema.parse(input);
  const fullText = `${parsed.subject}\n${parsed.body}`;

  let category: EmailCategory = 'general';
  let confidence: 'high' | 'medium' | 'low' = 'low';
  let suggestedTrackerStatus: TrackerStatus = 'saved';
  let summary = 'General email — review manually before updating your tracker.';

  if (OFFER_RE.test(fullText)) {
    category = 'offer';
    confidence = 'high';
    suggestedTrackerStatus = 'offer';
    summary = 'Offer detected! Review compensation/terms and update your Tracker to Offer.';
  } else if (REJECTION_RE.test(fullText)) {
    category = 'rejection';
    confidence = 'high';
    suggestedTrackerStatus = 'rejected';
    summary = 'Rejection / closed application update detected. Log it in Tracker to keep stats accurate.';
  } else if (INTERVIEW_RE.test(fullText)) {
    category = 'interview_invite';
    confidence = 'high';
    suggestedTrackerStatus = 'interview';
    summary = 'Interview invite detected! Confirm your slot and prepare your tailored project notes.';
  } else if (OA_RE.test(fullText)) {
    category = 'oa_invite';
    confidence = 'high';
    suggestedTrackerStatus = 'oa';
    summary = 'Online Assessment (OA) invite detected! Note the deadline and attempt before it expires.';
  } else if (DRIVE_RE.test(fullText)) {
    category = 'drive_announcement';
    confidence = 'medium';
    suggestedTrackerStatus = 'saved';
    summary = 'Hiring / Walk-In drive announcement detected. Check eligibility and register early.';
  }

  const company = inferCompany(parsed.from, parsed.subject);
  const role = inferRole(parsed.subject, parsed.body);
  const deadlineMatch = fullText.match(DEADLINE_RE);
  const deadline = deadlineMatch?.[1]?.trim() ?? null;
  const actionLinks = extractSafeLinks(parsed.body);
  const draftReply = buildDraftReply(category, company, role);

  return {
    category,
    confidence,
    suggestedTrackerStatus,
    company,
    role,
    deadline,
    actionLinks,
    summary,
    draftReply,
  };
}

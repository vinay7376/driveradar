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

export const EmailRiskLevelSchema = z.enum(['safe', 'caution', 'danger']);
export type EmailRiskLevel = z.infer<typeof EmailRiskLevelSchema>;

export interface EmailIntelResult {
  mode: 'gemini' | 'deterministic';
  category: EmailCategory;
  confidence: 'high' | 'medium' | 'low';
  suggestedTrackerStatus: TrackerStatus;
  company: string | null;
  role: string | null;
  deadline: string | null;
  actionLinks: string[];
  summary: string;
  draftReply: string | null;
  riskLevel: EmailRiskLevel;
  redFlags: string[];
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

const FEE_SCAM_RE =
  /\b(registration fee|security deposit|refundable deposit|training fee|laptop deposit|verification fee|pay\s+(?:rs\.?|inr|₹)?\s*\d|upi|gpay|phonepe|paytm)\b/i;
const BOND_TRAP_RE =
  /\b(\d+\s*[-]?\s*(?:year|yr|month)s?\s+bond|service agreement|liquidated damages|penalty of|submit original (?:documents|certificates|marksheet|degree)|withhold(?:ing)? original)\b/i;
const UNPAID_TRAP_RE =
  /\b(unpaid internship|no stipend|zero stipend|certificate[- ]only|pay to intern|stipend will not be provided)\b/i;
const MESSENGER_ONLY_RE =
  /\b(whatsapp only|dm on telegram|contact on telegram|message on whatsapp|reach out on whatsapp)\b/i;
const URGENCY_PAYMENT_RE =
  /\b(pay within \d+|limited seats.{0,25}pay|urgent.{0,30}(fee|deposit|payment)|confirm.{0,20}by paying)\b/i;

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
  role: string | null,
  riskLevel: EmailRiskLevel
): string | null {
  if (riskLevel === 'danger') return null;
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
 * Rule-based scam, fee, unpaid trap, and service-bond detector tailored for Indian freshers.
 */
export function detectScamRedFlags(
  from: string,
  subject: string,
  body: string
): { riskLevel: EmailRiskLevel; redFlags: string[] } {
  const fullText = `${subject}\n${body}`;
  const flags: string[] = [];
  let isDanger = false;

  if (FEE_SCAM_RE.test(fullText)) {
    isDanger = true;
    flags.push('Asks for money, registration/training fee, deposit, or UPI payment — real companies never charge candidates.');
  }
  if (URGENCY_PAYMENT_RE.test(fullText)) {
    isDanger = true;
    flags.push('High-pressure urgency combined with payment request detected (common job scam tactic).');
  }
  if (BOND_TRAP_RE.test(fullText)) {
    flags.push('Mentions a service bond, penalty clause, or submitting original documents — read carefully before signing.');
  }
  if (UNPAID_TRAP_RE.test(fullText)) {
    flags.push('Looks like an unpaid / certificate-only or pay-to-intern opportunity.');
  }
  if (MESSENGER_ONLY_RE.test(fullText)) {
    flags.push('Pushes you to WhatsApp or Telegram instead of an official email/ATS portal.');
  }

  const emailMatch = from.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
  if (emailMatch && FREE_EMAIL_DOMAINS.has(emailMatch[1].toLowerCase())) {
    if (isDanger || /\b(hr|recruiting|talent|interview|offer|selection)\b/i.test(fullText)) {
      flags.push(`Sent from a free personal domain (@${emailMatch[1].toLowerCase()}) rather than a verified company domain.`);
    }
  }

  const riskLevel: EmailRiskLevel = isDanger ? 'danger' : flags.length > 0 ? 'caution' : 'safe';
  return { riskLevel, redFlags: flags };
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
  const { riskLevel, redFlags } = detectScamRedFlags(parsed.from, parsed.subject, parsed.body);
  const draftReply = buildDraftReply(category, company, role, riskLevel);

  if (riskLevel === 'danger') {
    summary = 'High-risk scam/fee trap detected! Do NOT pay any money or share sensitive IDs.';
  }

  return {
    mode: 'deterministic',
    category,
    confidence,
    suggestedTrackerStatus,
    company,
    role,
    deadline,
    actionLinks,
    summary,
    draftReply,
    riskLevel,
    redFlags,
  };
}

const GeminiEmailIntelSchema = z.object({
  category: EmailCategorySchema,
  confidence: z.enum(['high', 'medium', 'low']),
  suggestedTrackerStatus: z.enum(['saved', 'applied', 'oa', 'interview', 'offer', 'rejected']),
  company: z.string().nullable().optional(),
  role: z.string().nullable().optional(),
  deadline: z.string().nullable().optional(),
  summary: z.string().min(8),
  draftReply: z.string().nullable().optional(),
  riskLevel: EmailRiskLevelSchema,
  redFlags: z.array(z.string()).default([]),
});

function mergeRiskLevel(a: EmailRiskLevel, b: EmailRiskLevel): EmailRiskLevel {
  const rank: Record<EmailRiskLevel, number> = { safe: 0, caution: 1, danger: 2 };
  return rank[a] >= rank[b] ? a : b;
}

/**
 * AI-powered Email Intelligence + Scam/Bond Trap Detector using GEMINI_API_KEY.
 * Always keeps deterministic link validation and safety red-flag floor so a real scam is never missed.
 */
export async function analyzeHiringEmailWithAI(
  input: EmailIntelInput,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<EmailIntelResult> {
  const baseline = analyzeHiringEmail(input);

  if (!apiKey || apiKey.trim().length === 0) {
    return baseline;
  }

  const prompt = [
    'You are DriveRadar Email Intelligence — an expert Indian fresher career safety & HR email analyzer.',
    'Analyze the hiring email below and return STRICT JSON ONLY with keys:',
    'category ("oa_invite"|"interview_invite"|"offer"|"rejection"|"drive_announcement"|"general"),',
    'confidence ("high"|"medium"|"low"),',
    'suggestedTrackerStatus ("saved"|"applied"|"oa"|"interview"|"offer"|"rejected"),',
    'company (string|null), role (string|null), deadline (string|null),',
    'summary (1-2 crisp sentences, direct advice),',
    'draftReply (string|null — null for rejections or danger scams; otherwise polite short reply),',
    'riskLevel ("safe"|"caution"|"danger" — danger for registration/training fees, deposits, UPI scams, or urgent payment traps; caution for service bonds, original doc retention, unpaid traps, personal email domains, or WhatsApp-only contact),',
    'redFlags (array of short concrete warning strings, empty array if clean).',
    'NEVER invent facts not present in the email.',
    `FROM: ${input.from || '(unknown)'}`,
    `SUBJECT: ${input.subject || '(none)'}`,
    `BODY:\n${input.body.slice(0, 6000)}`,
  ].join('\n');

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: 'minimal' },
          },
        }),
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      console.warn(`[email-intel] Gemini fallback to deterministic: HTTP ${res.status}`);
      return baseline;
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsedAi = GeminiEmailIntelSchema.safeParse(JSON.parse(cleanedJson));
    if (!parsedAi.success) {
      console.warn('[email-intel] Gemini JSON schema mismatch — falling back to deterministic.');
      return baseline;
    }

    const ai = parsedAi.data;
    const mergedRisk = mergeRiskLevel(baseline.riskLevel, ai.riskLevel);
    const mergedFlags = Array.from(
      new Set([...baseline.redFlags, ...ai.redFlags.map((f) => f.trim()).filter(Boolean)])
    ).slice(0, 8);

    return {
      mode: 'gemini',
      category: ai.category,
      confidence: ai.confidence,
      suggestedTrackerStatus: ai.suggestedTrackerStatus,
      company: ai.company?.trim() || baseline.company,
      role: ai.role?.trim() || baseline.role,
      deadline: ai.deadline?.trim() || baseline.deadline,
      actionLinks: baseline.actionLinks,
      summary: ai.summary.trim(),
      draftReply: mergedRisk === 'danger' ? null : (ai.draftReply ?? baseline.draftReply),
      riskLevel: mergedRisk,
      redFlags: mergedFlags,
    };
  } catch (err) {
    console.warn(
      '[email-intel] Gemini fallback to deterministic:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return baseline;
  }
}

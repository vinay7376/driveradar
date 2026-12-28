import { JobOpportunitySchema, type JobCategory, type JobOpportunity, type WorkMode } from './types';

export const KNOWN_CITIES = [
  'Bengaluru',
  'Hyderabad',
  'Pune',
  'Noida / NCR',
  'Chennai',
  'Mumbai',
  'Indore',
  'Jaipur',
  'Remote',
] as const;

export const KNOWN_SKILLS = [
  'C++',
  'Java',
  'Python',
  'Go',
  'DSA',
  'JavaScript',
  'TypeScript',
  'React',
  'Next.js',
  'Node.js',
  'Express',
  'PostgreSQL',
  'SQL',
  'MongoDB',
  'Redis',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'REST APIs',
  'GraphQL',
  'Tailwind CSS',
  'Git',
  'System Design',
  'Linux',
] as const;

const TRAP_REGEX = /\b(bpo|voice process|non[\s-]?voice|telecaller|telesales|international chat|sales executive|cold calling|customer support executive)\b/i;
const WALKIN_REGEX = /\b(walk[\s-]?in|in[\s-]?person|reporting time|venue|bring \d+ printed|mega\s?walkin)\b/i;
const STARTUP_REGEX = /\b(founder|founding|pre[\s-]?seed|seed|bootstrapped|early[\s-]?stage|\d+\s*(?:employees|people|person)|startup|dm me)\b/i;

export function detectCity(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('bengaluru') || lower.includes('bangalore')) return 'Bengaluru';
  if (lower.includes('hyderabad') || lower.includes('hitec city') || lower.includes('gachibowli')) return 'Hyderabad';
  if (lower.includes('pune') || lower.includes('hinjewadi')) return 'Pune';
  if (lower.includes('noida') || lower.includes('gurugram') || lower.includes('gurgaon') || lower.includes('delhi')) return 'Noida / NCR';
  if (lower.includes('chennai') || lower.includes('guindy') || lower.includes('omr')) return 'Chennai';
  if (lower.includes('mumbai') || lower.includes('navi mumbai')) return 'Mumbai';
  if (lower.includes('indore')) return 'Indore';
  if (lower.includes('jaipur')) return 'Jaipur';
  if (lower.includes('remote') || lower.includes('work from home') || lower.includes('wfh')) return 'Remote';
  return 'Bengaluru';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasSkillToken(text: string, token: string): boolean {
  const escaped = escapeRegex(token);
  const regex = new RegExp(`(?:^|[^a-zA-Z0-9_])${escaped}(?=$|[^a-zA-Z0-9_])`, 'i');
  return regex.test(text);
}

export function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];

  for (const skill of KNOWN_SKILLS) {
    const s = skill.toLowerCase();
    if (s === 'go') {
      if (/\b(golang|go language)\b/i.test(text) || (hasSkillToken(text, 'go') && /\b(backend|api|microservice|grpc|concurrency)\b/i.test(lower))) {
        found.push(skill);
      }
      continue;
    }
    if (s === 'c++') {
      if (/(?:^|[^a-zA-Z0-9_])c\+\+(?=$|[^a-zA-Z0-9_])/i.test(text) || hasSkillToken(text, 'cpp')) {
        found.push(skill);
      }
      continue;
    }
    if (hasSkillToken(text, s)) {
      found.push(skill);
    }
  }

  return found;
}

export function parseRawJobPost(rawText: string, nowId?: string): JobOpportunity {
  const text = rawText.trim();
  if (!text) {
    throw new Error('Job text cannot be empty.');
  }

  const lower = text.toLowerCase();
  const isTrap = TRAP_REGEX.test(lower);
  const isWalkin = WALKIN_REGEX.test(lower);
  const isStartup = STARTUP_REGEX.test(lower);
  const category: JobCategory = isWalkin ? 'walkin' : isStartup ? 'startup' : 'campus';

  const city = detectCity(text);
  const workMode: WorkMode = isWalkin
    ? 'On-Site'
    : lower.includes('remote') || lower.includes('wfh')
      ? 'Remote'
      : lower.includes('hybrid')
        ? 'Hybrid'
        : 'On-Site';

  const batchMatches = [...text.matchAll(/\b(2024|2025|2026|2027|2028)\b/g)].map((m) => m[1]);
  const batch = Array.from(new Set(batchMatches));
  if (batch.length === 0) batch.push('2026');

  const extractedSkills = extractSkills(text);
  const skills = extractedSkills.length > 0 ? extractedSkills : isTrap ? ['Communication'] : ['DSA', 'JavaScript', 'SQL'];

  const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
  const urlMatch = text.match(/https?:\/\/[^\s)]+/i);
  const ctcMatch = text.match(/(\d+(?:\.\d+)?\s*(?:–|-|to)\s*\d+(?:\.\d+)?\s*LPA|\d+(?:\.\d+)?\s*LPA|₹?\s*\d+k\s*\/\s*mo(?:nth)?)/i);
  const teamMatch = text.match(/(\d+\s*(?:employees|people|person))/i);
  const venueLine = text.split('\n').find((l) => /venue|address|sector|phase|building|tech\s?park/i.test(l));

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const rawFirst = lines[0] ?? 'New Company';
  const company = rawFirst
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(mega\s?walk[\s-]?in|walk[\s-]?in|alert|hiring|urgently|drive|job)\b/gi, '')
    .replace(/[—–:,]+/g, ' ')
    .replace(/^-+|-+$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36) || 'Parsed Company';

  const roleLine = lines.find((l) =>
    /(software|engineer|developer|intern|trainee|sde|backend|frontend|full[\s-]?stack|executive|analyst)/i.test(l)
  );
  const role = (roleLine ?? 'Software Engineer').replace(/^hiring\s*:?\s*/i, '').trim().slice(0, 56);

  const candidate: JobOpportunity = {
    id: nowId ?? `j_${Date.now()}`,
    company,
    role,
    category,
    source: 'Smart Paste',
    applyUrl: urlMatch?.[0],
    batch,
    city,
    workMode,
    ctc: ctcMatch ? ctcMatch[0].replace(/\s+/g, ' ').trim() : 'Disclosed in JD',
    postedAgo: 'Just now',
    postedAt: new Date().toISOString(),
    teamSize: teamMatch?.[1],
    stage: isStartup ? (lower.includes('pre-seed') ? 'Pre-Seed' : lower.includes('bootstrapped') ? 'Bootstrapped' : 'Seed / Early') : undefined,
    venue: isWalkin ? (venueLine?.replace(/^venue\s*:?\s*/i, '').trim() ?? `${city} (verify exact address)`) : undefined,
    driveDate: isWalkin ? 'Upcoming — Verify date in post' : undefined,
    docs: isWalkin ? 'Printed Resume, College ID, Govt ID' : undefined,
    founderEmail: emailMatch?.[0],
    isTech: !isTrap,
    skills,
    description: text,
    votes: { active: 1, oa: 0, bpo: isTrap ? 1 : 0, closed: 0 },
  };

  return JobOpportunitySchema.parse(candidate);
}

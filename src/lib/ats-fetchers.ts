import type { JobOpportunity } from './types';
import { detectCity, extractSkills } from './parser';

export interface GreenhouseJob {
  id: number | string;
  title: string;
  absolute_url: string;
  updated_at?: string;
  location?: { name?: string };
  content?: string;
}

export interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  categories?: {
    location?: string;
    commitment?: string;
  };
  descriptionPlain?: string;
}

export function cleanJobDescription(html: string): string {
  const decodeOnce = (s: string) =>
    s
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&#x27;|&apos;/g, "'")
      .replace(/&nbsp;|&#160;/g, ' ')
      .replace(/&amp;/g, '&');
  const decoded = decodeOnce(decodeOnce(html));
  return decoded.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function stripHtml(html: string): string {
  return cleanJobDescription(html);
}

export function normalizeGreenhouseJob(company: string, raw: GreenhouseJob): JobOpportunity {
  const description = stripHtml(raw.content ?? '');
  const combined = `${raw.title} ${raw.location?.name ?? ''} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `gh_${company.toLowerCase().replace(/\W+/g, '_')}_${raw.id}`,
    externalKey: `greenhouse:${company.toLowerCase()}:${raw.id}`,
    company,
    role: raw.title.trim(),
    category: /intern|graduate|university|new grad|campus/i.test(raw.title) ? 'campus' : 'mnc',
    source: 'Greenhouse',
    applyUrl: raw.absolute_url,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: detectCity(raw.location?.name ?? combined),
    workMode: /remote/i.test(raw.location?.name ?? '') ? 'Remote' : /hybrid/i.test(combined) ? 'Hybrid' : 'On-Site',
    ctc: 'See official portal',
    postedAgo: 'Live Sync',
    postedAt: raw.updated_at ?? new Date().toISOString(),
    isTech: !/\b(sales|bpo|voice process|recruiter|account executive)\b/i.test(raw.title),
    skills: skills.length > 0 ? skills : ['DSA', 'Git'],
    description: description.slice(0, 600) || `${raw.title} at ${company}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

export function normalizeLeverPosting(company: string, raw: LeverPosting): JobOpportunity {
  const description = (raw.descriptionPlain ?? '').trim();
  const loc = raw.categories?.location ?? '';
  const combined = `${raw.text} ${loc} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `lv_${company.toLowerCase().replace(/\W+/g, '_')}_${raw.id}`,
    externalKey: `lever:${company.toLowerCase()}:${raw.id}`,
    company,
    role: raw.text.trim(),
    category: /intern|graduate|fresher|campus/i.test(raw.text) ? 'campus' : 'mnc',
    source: 'Lever',
    applyUrl: raw.hostedUrl,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: detectCity(loc || combined),
    workMode: /remote/i.test(loc) ? 'Remote' : /hybrid/i.test(combined) ? 'Hybrid' : 'On-Site',
    ctc: 'See official portal',
    postedAgo: 'Live Sync',
    postedAt: raw.createdAt ? new Date(raw.createdAt).toISOString() : new Date().toISOString(),
    isTech: !/\b(sales|bpo|voice process|recruiter|account executive)\b/i.test(raw.text),
    skills: skills.length > 0 ? skills : ['DSA', 'Git'],
    description: description.slice(0, 600) || `${raw.text} at ${company}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

export interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  publishedAt?: string;
  location?: string;
  isRemote?: boolean;
  descriptionPlain?: string;
}

export function normalizeAshbyJob(company: string, raw: AshbyJob): JobOpportunity {
  const description = (raw.descriptionPlain ?? '').trim();
  const loc = raw.location ?? (raw.isRemote ? 'Remote' : '');
  const combined = `${raw.title} ${loc} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `ab_${company.toLowerCase().replace(/\W+/g, '_')}_${raw.id}`,
    externalKey: `ashby:${company.toLowerCase()}:${raw.id}`,
    company,
    role: raw.title.trim(),
    category: /intern|graduate|fresher|new grad|campus/i.test(raw.title) ? 'campus' : 'startup',
    source: 'Ashby',
    applyUrl: raw.jobUrl,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: raw.isRemote ? 'Remote' : detectCity(loc || combined),
    workMode: raw.isRemote || /remote/i.test(loc) ? 'Remote' : /hybrid/i.test(combined) ? 'Hybrid' : 'On-Site',
    ctc: 'See official portal',
    postedAgo: 'Live Sync',
    postedAt: raw.publishedAt ?? new Date().toISOString(),
    isTech: !/\b(sales|bpo|voice process|recruiter|account executive|legal|finance)\b/i.test(raw.title),
    skills: skills.length > 0 ? skills : ['TypeScript', 'Git'],
    description: description.slice(0, 600) || `${raw.title} at ${company}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

export interface RemotiveJob {
  id: number | string;
  title: string;
  company_name: string;
  url: string;
  candidate_required_location?: string;
  publication_date?: string;
  salary?: string;
  description?: string;
}

export function normalizeRemotiveJob(raw: RemotiveJob): JobOpportunity {
  const description = cleanJobDescription(raw.description ?? '');
  const loc = raw.candidate_required_location ?? 'Remote';
  const combined = `${raw.title} ${loc} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `rm_${raw.id}`,
    externalKey: `remotive:${raw.id}`,
    company: raw.company_name.trim() || 'Remote Company',
    role: raw.title.trim(),
    category: /intern|graduate|fresher|junior/i.test(raw.title) ? 'campus' : 'startup',
    source: 'Remotive',
    applyUrl: raw.url,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: 'Remote',
    workMode: 'Remote',
    ctc: raw.salary?.trim() || 'See official portal',
    postedAgo: 'Live Sync',
    postedAt: raw.publication_date ? new Date(raw.publication_date).toISOString() : new Date().toISOString(),
    isTech: !NON_TECH_EXCLUDE_RE.test(raw.title),
    skills: skills.length > 0 ? skills : ['JavaScript', 'Git'],
    description: description.slice(0, 600) || `${raw.title} at ${raw.company_name}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

export interface ArbeitnowJob {
  slug: string;
  title: string;
  company_name: string;
  url: string;
  location?: string;
  remote?: boolean;
  created_at?: number;
  description?: string;
}

export function normalizeArbeitnowJob(raw: ArbeitnowJob): JobOpportunity {
  const description = cleanJobDescription(raw.description ?? '');
  const loc = raw.location ?? (raw.remote ? 'Remote' : '');
  const combined = `${raw.title} ${loc} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `an_${raw.slug.slice(0, 80)}`,
    externalKey: `arbeitnow:${raw.slug}`,
    company: raw.company_name.trim() || 'Tech Company',
    role: raw.title.trim(),
    category: /intern|graduate|fresher|junior/i.test(raw.title) ? 'campus' : 'startup',
    source: 'Arbeitnow',
    applyUrl: raw.url,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: raw.remote ? 'Remote' : detectCity(loc || combined),
    workMode: raw.remote || /remote/i.test(loc) ? 'Remote' : /hybrid/i.test(combined) ? 'Hybrid' : 'On-Site',
    ctc: 'See official portal',
    postedAgo: 'Live Sync',
    postedAt: raw.created_at ? new Date(raw.created_at * 1000).toISOString() : new Date().toISOString(),
    isTech: !NON_TECH_EXCLUDE_RE.test(raw.title),
    skills: skills.length > 0 ? skills : ['Git', 'SQL'],
    description: description.slice(0, 600) || `${raw.title} at ${raw.company_name}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

export interface AdzunaJob {
  id: string | number;
  title: string;
  redirect_url: string;
  created?: string;
  description?: string;
  salary_min?: number;
  salary_max?: number;
  company?: { display_name?: string };
  location?: { display_name?: string };
}

function formatInrLpa(min?: number, max?: number): string {
  const validMin = typeof min === 'number' && Number.isFinite(min) && min > 0 ? min : null;
  const validMax = typeof max === 'number' && Number.isFinite(max) && max > 0 ? max : null;
  if (!validMin && !validMax) return 'See official portal';
  const toLpa = (n: number) => (n / 100000).toFixed(1).replace(/\.0$/, '');
  if (validMin && validMax && validMax > validMin) {
    return `₹${toLpa(validMin)}–${toLpa(validMax)} LPA`;
  }
  return `₹${toLpa((validMin ?? validMax)!)} LPA`;
}

export function normalizeAdzunaJob(raw: AdzunaJob): JobOpportunity {
  const company = raw.company?.display_name?.trim() || 'Indian Tech Employer';
  const loc = raw.location?.display_name?.trim() || 'India';
  const description = cleanJobDescription(raw.description ?? '');
  const combined = `${raw.title} ${loc} ${description}`;
  const skills = extractSkills(combined);

  return {
    id: `az_${raw.id}`,
    externalKey: `adzuna_in:${raw.id}`,
    company,
    role: raw.title.trim(),
    category: /intern|graduate|fresher|trainee|campus/i.test(raw.title) ? 'campus' : 'mnc',
    source: 'Adzuna India',
    applyUrl: raw.redirect_url,
    batch: /2027/.test(combined) ? ['2027'] : ['2026', '2025'],
    city: detectCity(loc || combined),
    workMode: /remote|work from home|wfh/i.test(combined)
      ? 'Remote'
      : /hybrid/i.test(combined)
        ? 'Hybrid'
        : 'On-Site',
    ctc: formatInrLpa(raw.salary_min, raw.salary_max),
    postedAgo: 'Live Sync',
    postedAt: raw.created ? new Date(raw.created).toISOString() : new Date().toISOString(),
    isTech: !NON_TECH_EXCLUDE_RE.test(raw.title),
    skills: skills.length > 0 ? skills : ['DSA', 'SQL'],
    description: description.slice(0, 600) || `${raw.title} at ${company}`,
    votes: { active: 1, oa: 0, bpo: 0, closed: 0 },
  };
}

const FRESHER_TECH_RE = /\b(engineer|developer|software|sde|intern|frontend|backend|full[\s-]?stack|data|graduate|trainee)\b/i;
const SENIOR_EXCLUDE_RE = /\b(senior|sr\.?|staff|principal|lead|tech lead|manager|director|head of|vp|vice president|architect|distinguished|evangelist|ii|iii|iv|3|4|5)\b/i;
const NON_TECH_EXCLUDE_RE = /\b(product management|project management|program management|devrel|developer relations|developer advocate|marketing|designer|design|recruiter|recruiting|talent|legal|counsel|finance|accounting|hr|hrbp|human resources|people partner|people ops|operations|sales|account executive|customer success|solutions consultant|business analyst|business growth|business development|growth intern|partnership|content writer|copywriter|social media|community manager)\b/i;

export function isFresherFriendlyTitle(title: string): boolean {
  if (!FRESHER_TECH_RE.test(title)) return false;
  if (SENIOR_EXCLUDE_RE.test(title)) return false;
  if (NON_TECH_EXCLUDE_RE.test(title)) return false;
  return true;
}

function canonicalJobKey(job: JobOpportunity): string {
  return `${job.company.toLowerCase().trim()}::${job.role.toLowerCase().trim()}::${job.city.toLowerCase().trim()}`;
}

/**
 * Deduplicate jobs across BOTH external ATS IDs and canonical company+role+city keys.
 * This ensures a manual/Telegram post and an automated Greenhouse/Lever sync merge into
 * one record, keeping the version with higher community trust.
 */
export function deduplicateJobs(jobs: JobOpportunity[]): JobOpportunity[] {
  const result: JobOpportunity[] = [];
  const byExternal = new Map<string, number>();
  const byCanonical = new Map<string, number>();

  for (const job of jobs) {
    const extKey = job.externalKey;
    const canonKey = canonicalJobKey(job);

    const matchIdx =
      (extKey !== undefined ? byExternal.get(extKey) : undefined) ?? byCanonical.get(canonKey);

    if (matchIdx === undefined) {
      const idx = result.length;
      result.push(job);
      if (extKey) byExternal.set(extKey, idx);
      byCanonical.set(canonKey, idx);
      continue;
    }

    const existing = result[matchIdx];
    const existingTrust = existing.votes.active + existing.votes.oa;
    const currentTrust = job.votes.active + job.votes.oa;
    if (currentTrust > existingTrust) {
      result[matchIdx] = {
        ...job,
        externalKey: job.externalKey ?? existing.externalKey,
        applyUrl: job.applyUrl ?? existing.applyUrl,
      };
    } else if (!existing.externalKey && job.externalKey) {
      result[matchIdx] = {
        ...existing,
        externalKey: job.externalKey,
        applyUrl: existing.applyUrl ?? job.applyUrl,
      };
    }
    if (extKey) byExternal.set(extKey, matchIdx);
    byCanonical.set(canonKey, matchIdx);
  }

  return result;
}

import { isSafeHttpUrl, type JobCategory, type JobOpportunity, type WorkMode } from './types';

export interface AlertFilterPrefs {
  city?: string;
  category?: JobCategory | 'all';
  workMode?: WorkMode | 'all';
  batch?: string;
  maxAgeHours?: number;
  limit?: number;
}

export interface DigestOutput {
  count: number;
  generatedAt: string;
  whatsappText: string;
  telegramText: string;
  emailSubject: string;
  emailBody: string;
}

const DEFAULT_SITE_URL = 'https://driveradar-nine.vercel.app';

export function filterAlertOpportunities(
  jobs: JobOpportunity[],
  prefs: AlertFilterPrefs = {},
  nowMs: number = Date.now()
): JobOpportunity[] {
  const limit = Math.max(1, Math.min(prefs.limit ?? 15, 50));
  const cityFilter = prefs.city && prefs.city !== 'all' ? prefs.city.toLowerCase() : null;
  const batchFilter = prefs.batch && prefs.batch !== 'all' ? prefs.batch : null;
  const maxAgeMs =
    prefs.maxAgeHours && prefs.maxAgeHours > 0 ? prefs.maxAgeHours * 60 * 60 * 1000 : null;

  return jobs
    .filter((job) => {
      if (!job.isTech) return false;
      if (prefs.category && prefs.category !== 'all' && job.category !== prefs.category) return false;
      if (prefs.workMode && prefs.workMode !== 'all' && job.workMode !== prefs.workMode) return false;
      if (cityFilter && job.city.toLowerCase() !== cityFilter) return false;
      if (batchFilter && !job.batch.includes(batchFilter)) return false;
      if (maxAgeMs && job.postedAt) {
        const ts = Date.parse(job.postedAt);
        if (!Number.isNaN(ts) && nowMs - ts > maxAgeMs) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.postedAt ?? '') - Date.parse(a.postedAt ?? ''))
    .slice(0, limit);
}

function getSafeApplyLink(job: JobOpportunity, siteUrl: string): string {
  if (job.applyUrl && isSafeHttpUrl(job.applyUrl)) {
    return job.applyUrl;
  }
  return siteUrl;
}

function getFilterLabel(prefs: AlertFilterPrefs): string {
  const parts: string[] = [];
  if (prefs.city && prefs.city !== 'all') parts.push(prefs.city);
  if (prefs.workMode && prefs.workMode !== 'all') parts.push(prefs.workMode);
  if (prefs.batch && prefs.batch !== 'all') parts.push(`Batch ${prefs.batch}`);
  if (prefs.maxAgeHours && prefs.maxAgeHours > 0) {
    parts.push(
      prefs.maxAgeHours >= 24
        ? `Last ${Math.round(prefs.maxAgeHours / 24)}d`
        : `Last ${prefs.maxAgeHours}h`
    );
  }
  return parts.length > 0 ? parts.join(' · ') : 'India Tech & Remote';
}

export function buildAlertsDigest(
  jobs: JobOpportunity[],
  prefs: AlertFilterPrefs = {},
  siteUrl: string = DEFAULT_SITE_URL,
  nowMs: number = Date.now()
): DigestOutput {
  const safeSiteUrl = isSafeHttpUrl(siteUrl) ? siteUrl : DEFAULT_SITE_URL;
  const matched = filterAlertOpportunities(jobs, prefs, nowMs);
  const label = getFilterLabel(prefs);
  const dateLabel = new Date(nowMs).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  if (matched.length === 0) {
    const emptyMsg = `No verified live roles matched "${label}" right now. Check all openings on ${safeSiteUrl}`;
    return {
      count: 0,
      generatedAt: new Date(nowMs).toISOString(),
      whatsappText: emptyMsg,
      telegramText: emptyMsg,
      emailSubject: `DriveRadar Alert (${dateLabel}) — No matching live roles`,
      emailBody: emptyMsg,
    };
  }

  const waLines: string[] = [
    `*DriveRadar Live Alert — ${label}*`,
    `_${dateLabel} · ${matched.length} verified ATS ${matched.length === 1 ? 'role' : 'roles'}_`,
    '',
  ];

  const tgLines: string[] = [
    `DriveRadar Live Alert — ${label}`,
    `${dateLabel} · ${matched.length} verified ATS ${matched.length === 1 ? 'role' : 'roles'}`,
    '',
  ];

  const emailLines: string[] = [
    `Hi,`,
    '',
    `Here are ${matched.length} verified live tech openings matching "${label}" (${dateLabel}):`,
    '',
  ];

  matched.forEach((job, idx) => {
    const num = idx + 1;
    const link = getSafeApplyLink(job, safeSiteUrl);
    const skillsText = job.skills.slice(0, 4).join(', ');
    const meta = `${job.city} (${job.workMode}) · Batch ${job.batch.join('/')} · ${job.source}`;

    waLines.push(`${num}. *${job.company}* — ${job.role}`);
    waLines.push(`   ${meta}`);
    if (skillsText) waLines.push(`   Skills: ${skillsText}`);
    waLines.push(`   Apply: ${link}`);
    waLines.push('');

    tgLines.push(`${num}. ${job.company} — ${job.role}`);
    tgLines.push(`   ${meta}`);
    if (skillsText) tgLines.push(`   Skills: ${skillsText}`);
    tgLines.push(`   ${link}`);
    tgLines.push('');

    emailLines.push(`${num}. ${job.company} — ${job.role}`);
    emailLines.push(`   Location: ${job.city} (${job.workMode}) | Batch: ${job.batch.join('/')} | Source: ${job.source}`);
    if (skillsText) emailLines.push(`   Skills: ${skillsText}`);
    emailLines.push(`   Apply: ${link}`);
    emailLines.push('');
  });

  waLines.push(`Tailor your resume truthfully & track OAs: ${safeSiteUrl}`);
  tgLines.push(`Tailor your resume truthfully & track OAs: ${safeSiteUrl}`);
  emailLines.push(`Browse all live companies: ${safeSiteUrl}/companies`);
  emailLines.push(`Open DriveRadar: ${safeSiteUrl}`);

  return {
    count: matched.length,
    generatedAt: new Date(nowMs).toISOString(),
    whatsappText: waLines.join('\n'),
    telegramText: tgLines.join('\n'),
    emailSubject: `DriveRadar: ${matched.length} verified ${label} ${matched.length === 1 ? 'role' : 'roles'} (${dateLabel})`,
    emailBody: emailLines.join('\n'),
  };
}

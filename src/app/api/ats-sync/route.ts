import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { upsertOpportunities } from '@/db/repositories/opportunities';
import {
  deduplicateJobs,
  isFresherFriendlyTitle,
  normalizeArbeitnowJob,
  normalizeAshbyJob,
  normalizeGreenhouseJob,
  normalizeHimalayasJob,
  normalizeJobicyJob,
  normalizeLeverPosting,
  normalizeRemotiveJob,
  normalizeSmartRecruitersJob,
  type ArbeitnowJob,
  type AshbyJob,
  type GreenhouseJob,
  type HimalayasJob,
  type JobicyJob,
  type LeverPosting,
  type RemotiveJob,
  type SmartRecruitersJob,
} from '@/lib/ats-fetchers';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import type { JobOpportunity } from '@/lib/types';

interface CachedAtsResponse {
  payload: {
    ok: true;
    liveReachable: boolean;
    boardsChecked: number;
    boardsHealthy: number;
    filteredOutSenior: number;
    syncedCount: number;
    persistenceMode: 'postgres' | 'memory-only';
    persistedCount: number;
    sourceStatus: Array<{ company: string; provider: string; ok: boolean; count: number; error?: string }>;
    jobs: JobOpportunity[];
    syncedAt: string;
  };
  storedAtMs: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
let cachedSync: CachedAtsResponse | null = null;

interface SourceSpec {
  company: string;
  provider: 'greenhouse' | 'lever' | 'ashby' | 'smartrecruiters';
  slug: string;
}

export const maxDuration = 60;

// Verified live public ATS boards (probed Jan 1, 2027 — HTTP 200 structured JSON APIs with active India/Remote roles).
const PUBLIC_BOARDS: SourceSpec[] = [
  // India-first product companies, fintechs & AI startups
  { company: 'Razorpay', provider: 'greenhouse', slug: 'razorpaysoftwareprivatelimited' },
  { company: 'Groww', provider: 'greenhouse', slug: 'groww' },
  { company: 'InMobi', provider: 'greenhouse', slug: 'inmobi' },
  { company: 'Druva', provider: 'greenhouse', slug: 'druva' },
  { company: 'HighRadius', provider: 'greenhouse', slug: 'highradius' },
  { company: 'CRED', provider: 'lever', slug: 'cred' },
  { company: 'Meesho', provider: 'lever', slug: 'meesho' },
  { company: 'Zeta', provider: 'lever', slug: 'zeta' },
  { company: 'Paytm', provider: 'lever', slug: 'paytm' },
  { company: 'Hevo Data', provider: 'lever', slug: 'hevodata' },
  { company: 'FamPay', provider: 'lever', slug: 'fampay' },
  { company: 'Pocket FM', provider: 'lever', slug: 'pocketfm' },
  { company: 'Sarvam AI', provider: 'ashby', slug: 'sarvam' },
  { company: 'Composio', provider: 'ashby', slug: 'composio' },
  // Global tech & MNCs with major India engineering hubs
  { company: 'Stripe', provider: 'greenhouse', slug: 'stripe' },
  { company: 'Databricks', provider: 'greenhouse', slug: 'databricks' },
  { company: 'Datadog', provider: 'greenhouse', slug: 'datadog' },
  { company: 'MongoDB', provider: 'greenhouse', slug: 'mongodb' },
  { company: 'Rubrik', provider: 'greenhouse', slug: 'rubrik' },
  { company: 'Zscaler', provider: 'greenhouse', slug: 'zscaler' },
  { company: 'Twilio', provider: 'greenhouse', slug: 'twilio' },
  { company: 'Okta', provider: 'greenhouse', slug: 'okta' },
  { company: 'Coinbase', provider: 'greenhouse', slug: 'coinbase' },
  { company: 'Cloudflare', provider: 'greenhouse', slug: 'cloudflare' },
  { company: 'GitLab', provider: 'greenhouse', slug: 'gitlab' },
  { company: 'Airbnb', provider: 'greenhouse', slug: 'airbnb' },
  { company: 'Elastic', provider: 'greenhouse', slug: 'elastic' },
  { company: 'Samsara', provider: 'greenhouse', slug: 'samsara' },
  { company: 'Affirm', provider: 'greenhouse', slug: 'affirm' },
  { company: 'Reddit', provider: 'greenhouse', slug: 'reddit' },
  { company: 'Pinterest', provider: 'greenhouse', slug: 'pinterest' },
  { company: 'Dropbox', provider: 'greenhouse', slug: 'dropbox' },
  { company: 'Toast', provider: 'greenhouse', slug: 'toast' },
  { company: 'Gusto', provider: 'greenhouse', slug: 'gusto' },
  { company: 'Instacart', provider: 'greenhouse', slug: 'instacart' },
  { company: 'Figma', provider: 'greenhouse', slug: 'figma' },
  { company: 'Robinhood', provider: 'greenhouse', slug: 'robinhood' },
  { company: 'Grafana Labs', provider: 'greenhouse', slug: 'grafanalabs' },
  { company: 'Algolia', provider: 'greenhouse', slug: 'algolia' },
  { company: 'LaunchDarkly', provider: 'greenhouse', slug: 'launchdarkly' },
  { company: 'Glean', provider: 'greenhouse', slug: 'gleanwork' },
  { company: 'Anthropic', provider: 'greenhouse', slug: 'anthropic' },
  { company: 'Vercel', provider: 'greenhouse', slug: 'vercel' },
  { company: 'Mercury', provider: 'greenhouse', slug: 'mercury' },
  { company: 'Honeycomb', provider: 'greenhouse', slug: 'honeycomb' },
  // High-growth remote devtool & AI startups (Ashby)
  { company: 'Supabase', provider: 'ashby', slug: 'supabase' },
  { company: 'PostHog', provider: 'ashby', slug: 'posthog' },
  { company: 'Resend', provider: 'ashby', slug: 'resend' },
  { company: 'Linear', provider: 'ashby', slug: 'linear' },
  { company: 'Vanta', provider: 'ashby', slug: 'vanta' },
  { company: 'Notion', provider: 'ashby', slug: 'notion' },
  { company: 'ClickHouse', provider: 'ashby', slug: 'clickhouse' },
  { company: 'Cohere', provider: 'ashby', slug: 'cohere' },
  { company: 'Perplexity', provider: 'ashby', slug: 'perplexity' },
  { company: 'LangChain', provider: 'ashby', slug: 'langchain' },
  { company: 'Ramp', provider: 'ashby', slug: 'ramp' },
  { company: 'Replit', provider: 'ashby', slug: 'replit' },
  { company: 'Render', provider: 'ashby', slug: 'render' },
  { company: 'ElevenLabs', provider: 'ashby', slug: 'elevenlabs' },
  { company: 'Sierra', provider: 'ashby', slug: 'sierra' },
  { company: 'Decagon', provider: 'ashby', slug: 'decagon' },
  { company: 'E2B', provider: 'ashby', slug: 'e2b' },
  // Newly verified India/MNC & developer-tool boards (SmartRecruiters, Greenhouse & Ashby)
  { company: 'Freshworks', provider: 'smartrecruiters', slug: 'Freshworks' },
  { company: 'Bosch', provider: 'smartrecruiters', slug: 'BoschGroup' },
  { company: 'Pure Storage', provider: 'greenhouse', slug: 'purestorage' },
  { company: 'Brex', provider: 'greenhouse', slug: 'brex' },
  { company: 'Discord', provider: 'greenhouse', slug: 'discord' },
  { company: 'Airtable', provider: 'greenhouse', slug: 'airtable' },
  { company: 'Modal', provider: 'ashby', slug: 'modal' },
  { company: 'Deepgram', provider: 'ashby', slug: 'deepgram' },
  { company: 'OpenRouter', provider: 'ashby', slug: 'openrouter' },
  { company: 'Clerk', provider: 'ashby', slug: 'clerk' },
  { company: 'Neon', provider: 'ashby', slug: 'neon' },
];

const INDIA_CITY_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|noida|gurugram|gurgaon|chennai|mumbai|delhi|ncr|kolkata|ahmedabad|indore|jaipur|kochi)\b/i;
const INDIA_OR_REMOTE_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|noida|gurugram|gurgaon|chennai|mumbai|delhi|ncr|kolkata|ahmedabad|indore|jaipur|kochi|remote)\b/i;

const PER_BOARD_LIMIT = 15;
const FETCH_BATCH_SIZE = 10;

async function fetchWithTimeout(url: string, ms = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

function prioritizeIndia<T>(items: T[], getText: (item: T) => string): T[] {
  return [...items].sort((a, b) => {
    const aIndia = INDIA_CITY_RE.test(getText(a)) ? 1 : 0;
    const bIndia = INDIA_CITY_RE.test(getText(b)) ? 1 : 0;
    return bIndia - aIndia;
  });
}

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'ats-sync'), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many sync requests. Please wait before retrying.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const now = Date.now();
  if (cachedSync && now - cachedSync.storedAtMs < CACHE_TTL_MS) {
    return NextResponse.json({
      ...cachedSync.payload,
      cached: true,
      cacheAgeSeconds: Math.round((now - cachedSync.storedAtMs) / 1000),
    });
  }

  const fetched: JobOpportunity[] = [];
  const sourceStatus: Array<{ company: string; provider: string; ok: boolean; count: number; error?: string }> = [];
  let filteredOutSenior = 0;

  const fetchBoard = async (board: SourceSpec) => {
    try {
      if (board.provider === 'greenhouse') {
        const res = await fetchWithTimeout(
          `https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs?content=true`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { jobs?: GreenhouseJob[] };
        const regional = (data.jobs ?? []).filter((j) =>
          INDIA_OR_REMOTE_RE.test(`${j.title} ${j.location?.name ?? ''}`)
        );
        const fresher = prioritizeIndia(
          regional.filter((j) => isFresherFriendlyTitle(j.title)),
          (j) => `${j.title} ${j.location?.name ?? ''}`
        );
        filteredOutSenior += regional.filter(
          (j) => /\b(engineer|developer|software|sde)\b/i.test(j.title) && !isFresherFriendlyTitle(j.title)
        ).length;
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map((j) => normalizeGreenhouseJob(board.company, j));
        fetched.push(...jobs);
        sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
      } else if (board.provider === 'lever') {
        const res = await fetchWithTimeout(
          `https://api.lever.co/v0/postings/${board.slug}?mode=json`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as LeverPosting[];
        const regional = (Array.isArray(data) ? data : []).filter((j) =>
          INDIA_OR_REMOTE_RE.test(`${j.text} ${j.categories?.location ?? ''}`)
        );
        const fresher = prioritizeIndia(
          regional.filter((j) => isFresherFriendlyTitle(j.text)),
          (j) => `${j.text} ${j.categories?.location ?? ''}`
        );
        filteredOutSenior += regional.filter(
          (j) => /\b(engineer|developer|software|sde)\b/i.test(j.text) && !isFresherFriendlyTitle(j.text)
        ).length;
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map((j) => normalizeLeverPosting(board.company, j));
        fetched.push(...jobs);
        sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
      } else if (board.provider === 'smartrecruiters') {
        const res = await fetchWithTimeout(
          `https://api.smartrecruiters.com/v1/companies/${board.slug}/postings?limit=25`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { content?: SmartRecruitersJob[] };
        const regional = (data.content ?? []).filter(
          (j) =>
            j.location?.remote ||
            INDIA_OR_REMOTE_RE.test(`${j.name} ${j.location?.fullLocation ?? ''} ${j.location?.city ?? ''}`)
        );
        const fresher = prioritizeIndia(
          regional.filter((j) => isFresherFriendlyTitle(j.name)),
          (j) => `${j.name} ${j.location?.fullLocation ?? ''}`
        );
        filteredOutSenior += regional.filter(
          (j) => /\b(engineer|developer|software|sde)\b/i.test(j.name) && !isFresherFriendlyTitle(j.name)
        ).length;
        const jobs = fresher
          .slice(0, PER_BOARD_LIMIT)
          .map((j) => normalizeSmartRecruitersJob(board.company, board.slug, j));
        fetched.push(...jobs);
        sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
      } else {
        const res = await fetchWithTimeout(
          `https://api.ashbyhq.com/posting-api/job-board/${board.slug}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { jobs?: AshbyJob[] };
        const regional = (data.jobs ?? []).filter(
          (j) => j.isRemote || INDIA_OR_REMOTE_RE.test(`${j.title} ${j.location ?? ''}`)
        );
        const fresher = prioritizeIndia(
          regional.filter((j) => isFresherFriendlyTitle(j.title)),
          (j) => `${j.title} ${j.location ?? ''}`
        );
        filteredOutSenior += regional.filter(
          (j) => /\b(engineer|developer|software|sde)\b/i.test(j.title) && !isFresherFriendlyTitle(j.title)
        ).length;
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map((j) => normalizeAshbyJob(board.company, j));
        fetched.push(...jobs);
        sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
      }
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Request failed';
      sourceStatus.push({ company: board.company, provider: board.provider, ok: false, count: 0, error });
    }
  };

  for (let i = 0; i < PUBLIC_BOARDS.length; i += FETCH_BATCH_SIZE) {
    await Promise.all(PUBLIC_BOARDS.slice(i, i + FETCH_BATCH_SIZE).map(fetchBoard));
  }

  // Free, zero-key public remote/global job APIs (Remotive, Arbeitnow, Jobicy & Himalayas)
  await Promise.allSettled([
    (async () => {
      try {
        const res = await fetchWithTimeout('https://remotive.com/api/remote-jobs?category=software-dev&limit=25');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { jobs?: RemotiveJob[] };
        const fresher = (data.jobs ?? []).filter(
          (j) =>
            isFresherFriendlyTitle(j.title) &&
            /worldwide|anywhere|india|asia|global|remote/i.test(j.candidate_required_location ?? 'worldwide')
        );
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map(normalizeRemotiveJob);
        fetched.push(...jobs);
        sourceStatus.push({ company: 'Remotive', provider: 'remotive', ok: true, count: jobs.length });
      } catch (err) {
        sourceStatus.push({
          company: 'Remotive',
          provider: 'remotive',
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Request failed',
        });
      }
    })(),
    (async () => {
      try {
        const res = await fetchWithTimeout('https://www.arbeitnow.com/api/job-board-api');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { data?: ArbeitnowJob[] };
        const fresher = prioritizeIndia(
          (data.data ?? []).filter(
            (j) =>
              isFresherFriendlyTitle(j.title) &&
              (j.remote || INDIA_OR_REMOTE_RE.test(`${j.title} ${j.location ?? ''}`))
          ),
          (j) => `${j.title} ${j.location ?? ''}`
        );
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map(normalizeArbeitnowJob);
        fetched.push(...jobs);
        sourceStatus.push({ company: 'Arbeitnow', provider: 'arbeitnow', ok: true, count: jobs.length });
      } catch (err) {
        sourceStatus.push({
          company: 'Arbeitnow',
          provider: 'arbeitnow',
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Request failed',
        });
      }
    })(),
    (async () => {
      try {
        const res = await fetchWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=20&tag=software');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { jobs?: JobicyJob[] };
        const fresher = (data.jobs ?? []).filter(
          (j) =>
            isFresherFriendlyTitle(j.jobTitle) &&
            /worldwide|anywhere|india|asia|apac|global|remote/i.test(j.jobGeo ?? 'worldwide')
        );
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map(normalizeJobicyJob);
        fetched.push(...jobs);
        sourceStatus.push({ company: 'Jobicy', provider: 'jobicy', ok: true, count: jobs.length });
      } catch (err) {
        sourceStatus.push({
          company: 'Jobicy',
          provider: 'jobicy',
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Request failed',
        });
      }
    })(),
    (async () => {
      try {
        const res = await fetchWithTimeout('https://himalayas.app/jobs/api?limit=25');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { jobs?: HimalayasJob[] };
        const fresher = (data.jobs ?? []).filter((j) => {
          const restrictions = (j.locationRestrictions ?? []).join(' ');
          return (
            isFresherFriendlyTitle(j.title) &&
            (!restrictions || /worldwide|anywhere|india|asia|apac|global/i.test(restrictions))
          );
        });
        const jobs = fresher.slice(0, PER_BOARD_LIMIT).map(normalizeHimalayasJob);
        fetched.push(...jobs);
        sourceStatus.push({ company: 'Himalayas', provider: 'himalayas', ok: true, count: jobs.length });
      } catch (err) {
        sourceStatus.push({
          company: 'Himalayas',
          provider: 'himalayas',
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : 'Request failed',
        });
      }
    })(),
  ]);

  const deduped = deduplicateJobs(fetched);
  const okBoards = sourceStatus.filter((s) => s.ok).length;
  const dbActive = isDatabaseConfigured();
  let persistedCount = 0;
  let dbPersistWarning: string | undefined;

  if (dbActive && deduped.length > 0) {
    try {
      persistedCount = await upsertOpportunities(deduped);
    } catch {
      dbPersistWarning = 'Database upsert skipped due to a transient error.';
    }
  }

  const payload = {
    ok: true as const,
    liveReachable: okBoards > 0,
    boardsChecked: sourceStatus.length,
    boardsHealthy: okBoards,
    filteredOutSenior,
    syncedCount: deduped.length,
    persistenceMode: dbActive ? ('postgres' as const) : ('memory-only' as const),
    persistedCount,
    ...(dbPersistWarning ? { dbPersistWarning } : {}),
    sourceStatus,
    jobs: deduped,
    syncedAt: new Date().toISOString(),
  };

  if (okBoards > 0 && !dbPersistWarning) {
    cachedSync = { payload, storedAtMs: Date.now() };
  }

  return NextResponse.json({ ...payload, cached: false, cacheAgeSeconds: 0 });
}

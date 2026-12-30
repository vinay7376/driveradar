import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { upsertOpportunities } from '@/db/repositories/opportunities';
import {
  deduplicateJobs,
  isFresherFriendlyTitle,
  normalizeAshbyJob,
  normalizeGreenhouseJob,
  normalizeLeverPosting,
  type AshbyJob,
  type GreenhouseJob,
  type LeverPosting,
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
  provider: 'greenhouse' | 'lever' | 'ashby';
  slug: string;
}

// Verified live public ATS boards (probed Dec 28, 2026 — structured JSON APIs only).
const PUBLIC_BOARDS: SourceSpec[] = [
  // India-heavy product companies & unicorns (Greenhouse + Lever)
  { company: 'Razorpay', provider: 'greenhouse', slug: 'razorpaysoftwareprivatelimited' },
  { company: 'CRED', provider: 'lever', slug: 'cred' },
  { company: 'Meesho', provider: 'lever', slug: 'meesho' },
  { company: 'Zeta', provider: 'lever', slug: 'zeta' },
  { company: 'Paytm', provider: 'lever', slug: 'paytm' },
  { company: 'Hevo Data', provider: 'lever', slug: 'hevodata' },
  { company: 'Rubrik', provider: 'greenhouse', slug: 'rubrik' },
  { company: 'Zscaler', provider: 'greenhouse', slug: 'zscaler' },
  { company: 'Stripe', provider: 'greenhouse', slug: 'stripe' },
  { company: 'Datadog', provider: 'greenhouse', slug: 'datadog' },
  { company: 'Coinbase', provider: 'greenhouse', slug: 'coinbase' },
  { company: 'Cloudflare', provider: 'greenhouse', slug: 'cloudflare' },
  { company: 'GitLab', provider: 'greenhouse', slug: 'gitlab' },
  // Global remote-friendly devtool/AI startups (Ashby)
  { company: 'Supabase', provider: 'ashby', slug: 'supabase' },
  { company: 'PostHog', provider: 'ashby', slug: 'posthog' },
  { company: 'Resend', provider: 'ashby', slug: 'resend' },
  { company: 'Linear', provider: 'ashby', slug: 'linear' },
  { company: 'Vanta', provider: 'ashby', slug: 'vanta' },
];

const INDIA_OR_REMOTE_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|noida|gurugram|gurgaon|chennai|mumbai|remote)\b/i;

async function fetchWithTimeout(url: string, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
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

  await Promise.all(
    PUBLIC_BOARDS.map(async (board) => {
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
          const fresher = regional.filter((j) => isFresherFriendlyTitle(j.title));
          filteredOutSenior += regional.filter(
            (j) => /\b(engineer|developer|software|sde)\b/i.test(j.title) && !isFresherFriendlyTitle(j.title)
          ).length;
          const jobs = fresher.slice(0, 4).map((j) => normalizeGreenhouseJob(board.company, j));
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
          const fresher = regional.filter((j) => isFresherFriendlyTitle(j.text));
          filteredOutSenior += regional.filter(
            (j) => /\b(engineer|developer|software|sde)\b/i.test(j.text) && !isFresherFriendlyTitle(j.text)
          ).length;
          const jobs = fresher.slice(0, 4).map((j) => normalizeLeverPosting(board.company, j));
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
          const fresher = regional.filter((j) => isFresherFriendlyTitle(j.title));
          filteredOutSenior += regional.filter(
            (j) => /\b(engineer|developer|software|sde)\b/i.test(j.title) && !isFresherFriendlyTitle(j.title)
          ).length;
          const jobs = fresher.slice(0, 3).map((j) => normalizeAshbyJob(board.company, j));
          fetched.push(...jobs);
          sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
        }
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Request failed';
        sourceStatus.push({ company: board.company, provider: board.provider, ok: false, count: 0, error });
      }
    })
  );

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
    boardsChecked: PUBLIC_BOARDS.length,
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

import { NextResponse } from 'next/server';
import {
  deduplicateJobs,
  normalizeGreenhouseJob,
  normalizeLeverPosting,
  type GreenhouseJob,
  type LeverPosting,
} from '@/lib/ats-fetchers';
import type { JobOpportunity } from '@/lib/types';

interface SourceSpec {
  company: string;
  provider: 'greenhouse' | 'lever';
  slug: string;
}

// Curated public ATS boards (legal, structured JSON endpoints — zero scraping/CAPTCHA bypass).
const PUBLIC_BOARDS: SourceSpec[] = [
  { company: 'Razorpay', provider: 'greenhouse', slug: 'razorpaysoftwareprivatelimited' },
  { company: 'Postman', provider: 'greenhouse', slug: 'postman' },
  { company: 'Groww', provider: 'lever', slug: 'groww' },
];

const INDIA_OR_REMOTE_RE = /\b(india|bengaluru|bangalore|hyderabad|pune|noida|gurugram|gurgaon|chennai|mumbai|remote)\b/i;
const FRESHER_TECH_RE = /\b(engineer|developer|software|sde|intern|frontend|backend|full[\s-]?stack|data|graduate|trainee)\b/i;

async function fetchWithTimeout(url: string, ms = 4000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET() {
  const fetched: JobOpportunity[] = [];
  const sourceStatus: Array<{ company: string; provider: string; ok: boolean; count: number }> = [];

  await Promise.all(
    PUBLIC_BOARDS.map(async (board) => {
      try {
        if (board.provider === 'greenhouse') {
          const res = await fetchWithTimeout(
            `https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs?content=true`
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as { jobs?: GreenhouseJob[] };
          const jobs = (data.jobs ?? [])
            .filter(
              (j) =>
                FRESHER_TECH_RE.test(j.title) &&
                INDIA_OR_REMOTE_RE.test(`${j.title} ${j.location?.name ?? ''}`)
            )
            .slice(0, 6)
            .map((j) => normalizeGreenhouseJob(board.company, j));
          fetched.push(...jobs);
          sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
        } else {
          const res = await fetchWithTimeout(
            `https://api.lever.co/v0/postings/${board.slug}?mode=json`
          );
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as LeverPosting[];
          const jobs = (Array.isArray(data) ? data : [])
            .filter(
              (j) =>
                FRESHER_TECH_RE.test(j.text) &&
                INDIA_OR_REMOTE_RE.test(`${j.text} ${j.categories?.location ?? ''}`)
            )
            .slice(0, 6)
            .map((j) => normalizeLeverPosting(board.company, j));
          fetched.push(...jobs);
          sourceStatus.push({ company: board.company, provider: board.provider, ok: true, count: jobs.length });
        }
      } catch {
        sourceStatus.push({ company: board.company, provider: board.provider, ok: false, count: 0 });
      }
    })
  );

  const deduped = deduplicateJobs(fetched);
  const anyLiveSuccess = sourceStatus.some((s) => s.ok);

  return NextResponse.json({
    ok: true,
    liveReachable: anyLiveSuccess,
    syncedCount: deduped.length,
    sourceStatus,
    jobs: deduped,
    syncedAt: new Date().toISOString(),
  });
}

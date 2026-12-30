import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { DEFAULT_JOBS } from '@/lib/data';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { JobCategorySchema, type JobCategory, type JobOpportunity } from '@/lib/types';

function filterOpportunities(
  jobs: JobOpportunity[],
  opts: { category?: JobCategory; city?: string; batch?: string; techOnly: boolean }
): JobOpportunity[] {
  return jobs
    .filter((job) => {
      if (opts.techOnly && !job.isTech) return false;
      if (opts.category && job.category !== opts.category) return false;
      if (opts.city && job.city.toLowerCase() !== opts.city.toLowerCase()) return false;
      if (opts.batch && !job.batch.includes(opts.batch)) return false;
      return true;
    })
    .map((job) => (job.founderEmail ? { ...job, founderEmail: undefined } : job));
}

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'v1-opportunities'), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const url = new URL(request.url);
  const rawCategory = url.searchParams.get('category')?.trim() || undefined;
  const city = url.searchParams.get('city')?.trim() || undefined;
  const batch = url.searchParams.get('batch')?.trim() || undefined;
  const techOnly = url.searchParams.get('techOnly') !== 'false';
  const rawLimit = Number(url.searchParams.get('limit') ?? '20');
  const rawOffset = Number(url.searchParams.get('offset') ?? '0');

  let category: JobCategory | undefined;
  if (rawCategory) {
    const parsedCat = JobCategorySchema.safeParse(rawCategory);
    if (!parsedCat.success) {
      return NextResponse.json(
        { error: 'Invalid category. Expected startup, walkin, campus, or mnc.' },
        { status: 400 }
      );
    }
    category = parsedCat.data;
  }
  if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100) {
    return NextResponse.json({ error: 'limit must be an integer between 1 and 100.' }, { status: 400 });
  }
  if (!Number.isInteger(rawOffset) || rawOffset < 0) {
    return NextResponse.json({ error: 'offset must be a non-negative integer.' }, { status: 400 });
  }

  const dbActive = isDatabaseConfigured();
  let total: number;
  let items: JobOpportunity[];

  if (dbActive) {
    const result = await queryActiveOpportunities({
      category,
      city,
      batch,
      techOnly,
      limit: rawLimit,
      offset: rawOffset,
      includeFounderEmail: false,
    });
    total = result.total;
    items = result.items;
  } else {
    const filtered = filterOpportunities(DEFAULT_JOBS, { category, city, batch, techOnly });
    total = filtered.length;
    items = filtered.slice(rawOffset, rawOffset + rawLimit);
  }

  return NextResponse.json(
    {
      persistenceMode: dbActive ? 'postgres' : 'snapshot-fallback',
      total,
      limit: rawLimit,
      offset: rawOffset,
      items,
    },
    { status: 200 }
  );
}

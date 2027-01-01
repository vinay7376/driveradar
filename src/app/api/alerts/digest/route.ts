import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { buildAlertsDigest, type AlertFilterPrefs } from '@/lib/alerts-digest';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { JobCategorySchema, WorkModeSchema, type JobOpportunity } from '@/lib/types';

export async function GET(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'alerts-digest'), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const url = new URL(request.url);
  const format = (url.searchParams.get('format') ?? 'json').toLowerCase();
  const city = url.searchParams.get('city')?.trim() || 'all';
  const batch = url.searchParams.get('batch')?.trim() || 'all';
  const rawCategory = url.searchParams.get('category')?.trim() || '';
  const rawMode = url.searchParams.get('mode')?.trim() || '';
  const rawHours = url.searchParams.get('hours');
  const rawLimit = Number(url.searchParams.get('limit') ?? '15');

  const prefs: AlertFilterPrefs = {
    city,
    batch,
    limit: Number.isFinite(rawLimit) ? Math.max(1, Math.min(Math.round(rawLimit), 50)) : 15,
  };

  if (rawCategory && rawCategory !== 'all') {
    const parsedCat = JobCategorySchema.safeParse(rawCategory);
    if (!parsedCat.success) {
      return NextResponse.json({ error: 'Invalid category parameter.' }, { status: 400 });
    }
    prefs.category = parsedCat.data;
  }

  if (rawMode && rawMode !== 'all') {
    const parsedMode = WorkModeSchema.safeParse(rawMode);
    if (!parsedMode.success) {
      return NextResponse.json({ error: 'Invalid mode parameter.' }, { status: 400 });
    }
    prefs.workMode = parsedMode.data;
  }

  if (rawHours) {
    const hours = Number(rawHours);
    if (Number.isFinite(hours) && hours > 0) {
      prefs.maxAgeHours = Math.min(hours, 24 * 90);
    }
  }

  let jobs: JobOpportunity[] = [];
  if (isDatabaseConfigured()) {
    try {
      const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
      jobs = res.items;
    } catch {
      return NextResponse.json(
        { error: 'Unable to load live opportunities for digest right now.' },
        { status: 503 }
      );
    }
  }

  const origin = `${url.protocol}//${url.host}`;
  const siteUrl = origin.includes('localhost') ? 'https://driveradar-nine.vercel.app' : origin;
  const digest = buildAlertsDigest(jobs, prefs, siteUrl);

  if (format === 'whatsapp') {
    return new NextResponse(digest.whatsappText, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  if (format === 'telegram') {
    return new NextResponse(digest.telegramText, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  if (format === 'email') {
    return new NextResponse(`${digest.emailSubject}\n\n${digest.emailBody}`, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return NextResponse.json({
    ok: true,
    persistenceMode: isDatabaseConfigured() ? 'postgres' : 'memory-only',
    filters: prefs,
    ...digest,
  });
}

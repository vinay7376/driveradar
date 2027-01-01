import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { queryActiveOpportunities } from '@/db/repositories/opportunities';
import { buildAlertsDigest } from '@/lib/alerts-digest';
import { getAlertsConfig, sendEmailAlert, sendTelegramAlert, type SendResult } from '@/lib/alerts-sender';
import type { JobOpportunity } from '@/lib/types';

function isAuthorizedCron(request: Request): { ok: boolean; status: number; error?: string } {
  const secret = process.env.CRON_SECRET?.trim() || process.env.ALERTS_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return {
      ok: false,
      status: 503,
      error: 'CRON_SECRET (or ALERTS_WEBHOOK_SECRET) is not configured on the server.',
    };
  }
  const authHeader = request.headers.get('authorization') ?? '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1]?.trim() ?? '';
  if (!provided) {
    return { ok: false, status: 401, error: 'Missing Bearer authorization token.' };
  }

  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: 'Invalid authorization token.' };
  }
  return { ok: true, status: 200 };
}

export async function POST(request: Request) {
  const auth = isAuthorizedCron(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  let body: { hours?: number; limit?: number; city?: string; channels?: string[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }

  const hours = typeof body.hours === 'number' && body.hours > 0 ? Math.min(body.hours, 24 * 30) : 24;
  const limit = typeof body.limit === 'number' ? Math.max(1, Math.min(Math.round(body.limit), 20)) : 10;
  const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim() : 'all';
  const requestedChannels = Array.isArray(body.channels) && body.channels.length > 0
    ? body.channels.map((c) => c.toLowerCase())
    : ['telegram', 'email'];

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: 'DATABASE_URL is not configured.' },
      { status: 503 }
    );
  }

  let jobs: JobOpportunity[] = [];
  try {
    const res = await queryActiveOpportunities({ limit: 500, techOnly: true });
    jobs = res.items;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Failed to load live opportunities from Postgres.' },
      { status: 503 }
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://driveradar-nine.vercel.app';
  const digest = buildAlertsDigest(jobs, { city, maxAgeHours: hours, limit }, siteUrl);

  if (digest.count === 0) {
    return NextResponse.json({
      ok: true,
      sent: false,
      reason: 'No new verified roles matched the alert window.',
      count: 0,
      results: [],
    });
  }

  const config = getAlertsConfig();
  const results: SendResult[] = [];

  if (requestedChannels.includes('telegram')) {
    results.push(await sendTelegramAlert(digest.telegramText, config));
  }
  if (requestedChannels.includes('email')) {
    results.push(await sendEmailAlert(digest.emailSubject, digest.emailBody, config));
  }

  const anySent = results.some((r) => r.ok);
  return NextResponse.json({
    ok: true,
    sent: anySent,
    count: digest.count,
    results,
  });
}

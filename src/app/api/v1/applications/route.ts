import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { createUserApplication, listUserApplications } from '@/db/repositories/applications';
import { ensureAppUserExists } from '@/db/repositories/users';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { TrackerEntrySchema } from '@/lib/types';

export async function GET(request: Request) {
  const session = await getAuthenticatedUser(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'PostgreSQL DATABASE_URL is not configured yet.' },
      { status: 503 }
    );
  }

  const items = await listUserApplications(session.userId);
  return NextResponse.json({ items, total: items.length }, { status: 200 });
}

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'v1-applications-post'), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const session = await getAuthenticatedUser(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'PostgreSQL DATABASE_URL is not configured yet.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = TrackerEntrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid application payload.' },
      { status: 400 }
    );
  }

  try {
    await ensureAppUserExists(session);
    const created = await createUserApplication(session.userId, parsed.data);
    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err) {
    const code = (err as { code?: string; cause?: { code?: string } })?.code
      ?? (err as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') {
      return NextResponse.json(
        { error: 'This opportunity is already in your tracker.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Unable to save application.' }, { status: 500 });
  }
}

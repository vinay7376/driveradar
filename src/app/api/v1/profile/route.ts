import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/db';
import { getUserMasterProfile, upsertUserProfile } from '@/db/repositories/profile';
import { ensureAppUserExists } from '@/db/repositories/users';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { MasterProfileSchema } from '@/lib/types';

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

  const profile = await getUserMasterProfile(session.userId);
  if (!profile) {
    return NextResponse.json({ profile: null }, { status: 200 });
  }
  return NextResponse.json({ profile }, { status: 200 });
}

export async function PUT(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'v1-profile-put'), 20, 60_000);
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

  const parsed = MasterProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid profile payload.' },
      { status: 400 }
    );
  }

  await ensureAppUserExists(session, parsed.data.name);
  await upsertUserProfile(session.userId, parsed.data);
  return NextResponse.json({ ok: true, profile: parsed.data }, { status: 200 });
}

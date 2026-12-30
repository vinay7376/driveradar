import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, isDatabaseConfigured } from '@/db';
import { ensureAppUserExists } from '@/db/repositories/users';
import { opportunityVotes } from '@/db/schema';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { VoteKindSchema } from '@/lib/types';

const VotePayloadSchema = z.object({
  opportunityId: z.string().uuid('Valid opportunity UUID is required.'),
  kind: VoteKindSchema,
});

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'v1-votes-post'), 30, 60_000);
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

  const parsed = VotePayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid vote payload.' },
      { status: 400 }
    );
  }

  try {
    await ensureAppUserExists(session);
    const db = getDb();
    await db.insert(opportunityVotes).values({
      opportunityId: parsed.data.opportunityId,
      userId: session.userId,
      kind: parsed.data.kind,
    });
    return NextResponse.json({ ok: true, vote: parsed.data }, { status: 201 });
  } catch (err) {
    const code =
      (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') {
      return NextResponse.json(
        { error: 'You already cast this vote on this opportunity.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: 'Unable to record vote.' }, { status: 500 });
  }
}

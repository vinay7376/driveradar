import { NextResponse } from 'next/server';
import { analyzeHiringEmailWithAI, EmailIntelInputSchema } from '@/lib/email-intel';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'email-intel'), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = EmailIntelInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid email payload.' },
      { status: 400 }
    );
  }

  const result = await analyzeHiringEmailWithAI(parsed.data);
  return NextResponse.json({ ok: true, result }, { status: 200 });
}

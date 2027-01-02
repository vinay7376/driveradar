import { NextResponse } from 'next/server';
import {
  evaluateMockAnswerWithAI,
  generateMockQuestionsWithAI,
  MockInterviewRequestSchema,
} from '@/lib/mock-interview';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'mock-interview'), 20, 60_000);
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

  const parsed = MockInterviewRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid mock interview payload.' },
      { status: 400 }
    );
  }

  if (parsed.data.action === 'questions') {
    const result = await generateMockQuestionsWithAI(parsed.data);
    return NextResponse.json({ ok: true, result }, { status: 200 });
  }

  const result = await evaluateMockAnswerWithAI(parsed.data);
  return NextResponse.json({ ok: true, result }, { status: 200 });
}

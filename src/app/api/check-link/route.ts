import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkPublicJobLink, isPublicHttpUrl } from '@/lib/link-checker';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';

const CheckLinkSchema = z.object({
  url: z
    .string()
    .trim()
    .min(8, 'Provide a valid job URL.')
    .max(2048)
    .refine(isPublicHttpUrl, 'Only public http:// or https:// URLs are allowed.'),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'check-link'), 20, 60_000);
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

  const parsed = CheckLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid URL.' },
      { status: 400 }
    );
  }

  try {
    const result = await checkPublicJobLink(parsed.data.url);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to check link.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

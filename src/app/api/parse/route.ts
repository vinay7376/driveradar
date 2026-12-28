import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseRawJobPost } from '@/lib/parser';

const ParseRequestSchema = z.object({
  rawText: z.string().trim().min(10, 'Please paste at least 10 characters of a job post or JD.').max(15000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ParseRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid input payload.' },
        { status: 400 }
      );
    }

    const job = parseRawJobPost(parsed.data.rawText);
    return NextResponse.json({ job }, { status: 200 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : 'Unable to parse job post.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

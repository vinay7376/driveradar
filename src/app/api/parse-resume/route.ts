import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseResumeText } from '@/lib/resume-parser';

const ResumeParseSchema = z.object({
  rawText: z.string().trim().min(20, 'Paste or upload at least 20 characters of resume text.').max(25000),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ResumeParseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid resume payload.' },
        { status: 400 }
      );
    }

    const result = parseResumeText(parsed.data.rawText);
    return NextResponse.json({ parsed: result }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse resume.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

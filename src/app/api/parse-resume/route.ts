import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import {
  extractTextFromResumeFile,
  MAX_RESUME_UPLOAD_BYTES,
  ResumeExtractError,
} from '@/lib/resume-extract';
import { parseResumeText } from '@/lib/resume-parser';

const ResumeParseSchema = z.object({
  rawText: z.string().trim().min(20, 'Paste or upload at least 20 characters of resume text.').max(25000),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'parse-resume'), 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const contentType = request.headers.get('content-type') ?? '';

    if (contentType.toLowerCase().includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'Missing resume file field ("file").' },
          { status: 400 }
        );
      }
      if (file.size > MAX_RESUME_UPLOAD_BYTES) {
        return NextResponse.json(
          { error: 'File exceeds the 5 MB upload limit.' },
          { status: 413 }
        );
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const extracted = await extractTextFromResumeFile(file.name, file.type, bytes);
      const bounded = extracted.text.slice(0, 25000);
      const result = parseResumeText(bounded);

      return NextResponse.json(
        {
          parsed: result,
          extractedText: bounded.slice(0, 4000),
          meta: {
            format: extracted.format,
            fileName: file.name,
            extractedChars: bounded.length,
          },
        },
        { status: 200 }
      );
    }

    const body = await request.json();
    const parsed = ResumeParseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid resume payload.' },
        { status: 400 }
      );
    }

    const result = parseResumeText(parsed.data.rawText);
    return NextResponse.json(
      {
        parsed: result,
        meta: {
          format: 'text',
          extractedChars: parsed.data.rawText.length,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof ResumeExtractError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const message = err instanceof Error ? err.message : 'Unable to parse resume.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateTailoredPitch } from '@/lib/ai-provider';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { JobOpportunitySchema, ProjectItemSchema } from '@/lib/types';

const TailorProfileSchema = z.object({
  name: z.string().default('Candidate'),
  email: z.string().default(''),
  phone: z.string().default(''),
  city: z.string().default('India'),
  college: z.string().default(''),
  batch: z.string().default(''),
  cgpa: z.string().default(''),
  github: z.string().default(''),
  linkedin: z.string().default(''),
  portfolio: z.string().optional(),
  expectedCtc: z.string().default(''),
  notice: z.string().default('Immediate'),
  skills: z.array(z.string()).default([]),
  projects: z.array(ProjectItemSchema).default([]),
});

const TailorRequestSchema = z.object({
  job: JobOpportunitySchema,
  profile: TailorProfileSchema,
  selectedProjectIds: z.array(z.string()).default([]),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'tailor'), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for resume tailoring. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }
  try {
    const body = await request.json();
    const parsed = TailorRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid tailor request.' },
        { status: 400 }
      );
    }

    const result = await generateTailoredPitch(
      parsed.data.job,
      parsed.data.profile,
      parsed.data.selectedProjectIds
    );
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Unable to generate tailored output.' }, { status: 500 });
  }
}

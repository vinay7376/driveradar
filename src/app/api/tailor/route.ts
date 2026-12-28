import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateTailoredPitch } from '@/lib/ai-provider';
import { JobOpportunitySchema, MasterProfileSchema } from '@/lib/types';

const TailorRequestSchema = z.object({
  job: JobOpportunitySchema,
  profile: MasterProfileSchema,
  selectedProjectIds: z.array(z.string()).default([]),
});

export async function POST(request: Request) {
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

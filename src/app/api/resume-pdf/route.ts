import React from 'react';
import { renderToBuffer } from '@react-pdf/renderer';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ResumePdfDocument } from '@/components/ResumePdfDocument';
import { buildTailoredOutput } from '@/lib/matcher';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { JobOpportunitySchema, MasterProfileSchema } from '@/lib/types';

const PdfRequestSchema = z.object({
  job: JobOpportunitySchema,
  profile: MasterProfileSchema,
  selectedProjectIds: z.array(z.string()).default([]),
  summaryOverride: z.string().optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'resume-pdf'), 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded for PDF generation. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }
  try {
    const body = await request.json();
    const parsed = PdfRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid PDF request.' },
        { status: 400 }
      );
    }

    const { job, profile, selectedProjectIds, summaryOverride } = parsed.data;
    const tailored = buildTailoredOutput(job, profile, selectedProjectIds);

    const element = React.createElement(ResumePdfDocument, {
      profile,
      targetRole: job.role,
      targetCompany: job.company,
      summary: summaryOverride ?? tailored.summary,
      prioritizedSkills: tailored.prioritizedSkills,
      projects: tailored.selectedProjects,
    });

    const buffer = await renderToBuffer(element as unknown as Parameters<typeof renderToBuffer>[0]);
    const safeName = `${profile.name}_${job.company}_Resume`
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 80);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${safeName}.pdf"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'PDF rendering failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

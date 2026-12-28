import { NextResponse } from 'next/server';
import { buildJobFromFounderPost, FounderPostInputSchema } from '@/lib/founder-post';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = FounderPostInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid submission.' },
        { status: 400 }
      );
    }

    const job = buildJobFromFounderPost(parsed.data);
    return NextResponse.json({ job, autoFlaggedNonTech: !job.isTech }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to publish opportunity.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isDatabaseConfigured } from '@/db';
import { deleteUserApplication, updateUserApplication } from '@/db/repositories/applications';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { TrackerStatusSchema } from '@/lib/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PatchApplicationSchema = z
  .object({
    status: TrackerStatusSchema.optional(),
    notes: z.string().max(4000).optional(),
    timelineNote: z.string().max(300).optional(),
  })
  .refine((val) => val.status !== undefined || val.notes !== undefined, {
    message: 'Provide at least status or notes to update.',
  });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedUser(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid application id.' }, { status: 400 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'PostgreSQL DATABASE_URL is not configured yet.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = PatchApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid update payload.' },
      { status: 400 }
    );
  }

  const updated = await updateUserApplication(session.userId, id, parsed.data);
  if (!updated) {
    return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  }
  return NextResponse.json({ item: updated }, { status: 200 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedUser(request);
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid application id.' }, { status: 400 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'PostgreSQL DATABASE_URL is not configured yet.' },
      { status: 503 }
    );
  }

  const deleted = await deleteUserApplication(session.userId, id);
  if (!deleted) {
    return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, id }, { status: 200 });
}

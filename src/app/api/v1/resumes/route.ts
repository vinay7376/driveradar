import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb, isDatabaseConfigured } from '@/db';
import { ensureAppUserExists } from '@/db/repositories/users';
import { resumeDocuments } from '@/db/schema';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import {
  createSignedResumeUrl,
  isSupabaseStorageConfigured,
  MAX_STORED_RESUME_BYTES,
  uploadResumeToSupabase,
} from '@/lib/storage-provider';

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'PostgreSQL DATABASE_URL is not configured yet.' },
      { status: 503 }
    );
  }

  const db = getDb();
  const rows = await db
    .select({
      id: resumeDocuments.id,
      fileName: resumeDocuments.fileName,
      mimeType: resumeDocuments.mimeType,
      sizeBytes: resumeDocuments.sizeBytes,
      storageKey: resumeDocuments.storageKey,
      createdAt: resumeDocuments.createdAt,
    })
    .from(resumeDocuments)
    .where(eq(resumeDocuments.userId, user.userId))
    .orderBy(desc(resumeDocuments.createdAt))
    .limit(20);

  const storageReady = isSupabaseStorageConfigured();
  const items = await Promise.all(
    rows.map(async (row) => {
      let downloadUrl: string | null = null;
      if (storageReady) {
        try {
          downloadUrl = await createSignedResumeUrl(row.storageKey, 300);
        } catch {
          downloadUrl = null;
        }
      }
      return {
        id: row.id,
        fileName: row.fileName,
        mimeType: row.mimeType,
        sizeBytes: row.sizeBytes,
        createdAt: row.createdAt.toISOString(),
        downloadUrl,
      };
    })
  );

  return NextResponse.json({ items, total: items.length }, { status: 200 });
}

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, 'v1-resumes-upload'), 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const user = await getAuthenticatedUser(request);
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  if (!isDatabaseConfigured() || !isSupabaseStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          'Cloud resume storage is not configured yet (requires DATABASE_URL, SUPABASE_URL, and SUPABASE_SERVICE_ROLE_KEY).',
      },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data upload.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing file field ("file").' }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
  }
  if (file.size > MAX_STORED_RESUME_BYTES) {
    return NextResponse.json({ error: 'File exceeds the 5 MB upload limit.' }, { status: 413 });
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const stored = await uploadResumeToSupabase(user.userId, file.name, bytes);

    await ensureAppUserExists(user);
    const db = getDb();
    const [inserted] = await db
      .insert(resumeDocuments)
      .values({
        userId: user.userId,
        fileName: file.name,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        storageKey: stored.storageKey,
        sha256: stored.sha256,
      })
      .returning({
        id: resumeDocuments.id,
        fileName: resumeDocuments.fileName,
        mimeType: resumeDocuments.mimeType,
        sizeBytes: resumeDocuments.sizeBytes,
        createdAt: resumeDocuments.createdAt,
      });

    return NextResponse.json(
      {
        item: {
          ...inserted,
          createdAt: inserted.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to upload resume.';
    const status = /Unsupported/i.test(message) ? 415 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

import { createHash, randomUUID } from 'node:crypto';

export const MAX_STORED_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_RESUME_BUCKET = 'resumes';

const ALLOWED_EXTENSIONS = new Map<string, string>([
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.txt', 'text/plain'],
  ['.md', 'text/markdown'],
]);

export interface StoredResumeObject {
  bucket: string;
  storageKey: string;
  sizeBytes: number;
  sha256: string;
  mimeType: string;
}

export function isSupabaseStorageConfigured(): boolean {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return Boolean(url && key && /^https?:\/\//i.test(url));
}

/**
 * Generates a deterministic, path-traversal-safe storage key scoped to userId.
 * Example: "<userId>/<uuid>.pdf"
 */
export function buildResumeStorageKey(userId: string, originalFileName: string): {
  storageKey: string;
  mimeType: string;
} {
  const safeUser = userId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUser) {
    throw new Error('Valid userId is required to build a resume storage key.');
  }
  const lower = originalFileName.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';
  const mimeType = ALLOWED_EXTENSIONS.get(ext);
  if (!mimeType) {
    throw new Error('Unsupported resume format. Only .pdf, .docx, .txt, and .md are allowed.');
  }
  return {
    storageKey: `${safeUser}/${randomUUID()}${ext}`,
    mimeType,
  };
}

/**
 * Uploads a validated resume binary to a private Supabase Storage bucket via REST API.
 * Zero extra SDK dependencies; fails closed when SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are unset.
 */
export async function uploadResumeToSupabase(
  userId: string,
  originalFileName: string,
  bytes: Uint8Array,
  bucket = process.env.SUPABASE_RESUME_BUCKET?.trim() || DEFAULT_RESUME_BUCKET
): Promise<StoredResumeObject> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage is not configured (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY).');
  }
  if (!bytes || bytes.length === 0) {
    throw new Error('Cannot upload an empty resume file.');
  }
  if (bytes.length > MAX_STORED_RESUME_BYTES) {
    throw new Error('Resume file exceeds the 5 MB storage limit.');
  }

  const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  const { storageKey, mimeType } = buildResumeStorageKey(userId, originalFileName);
  const sha256 = createHash('sha256').update(bytes).digest('hex');

  const res = await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${storageKey}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      'Content-Type': mimeType,
      'x-upsert': 'false',
    },
    body: Buffer.from(bytes),
  });

  if (!res.ok) {
    throw new Error(`Supabase Storage upload failed (HTTP ${res.status}).`);
  }

  return {
    bucket,
    storageKey,
    sizeBytes: bytes.length,
    sha256,
    mimeType,
  };
}

/**
 * Creates a short-lived signed download URL for a private resume object.
 */
export async function createSignedResumeUrl(
  storageKey: string,
  expiresInSeconds = 300,
  bucket = process.env.SUPABASE_RESUME_BUCKET?.trim() || DEFAULT_RESUME_BUCKET
): Promise<string> {
  if (!isSupabaseStorageConfigured()) {
    throw new Error('Supabase Storage is not configured.');
  }
  const cleanKey = storageKey.replace(/^\/+/, '');
  if (!cleanKey || cleanKey.includes('..')) {
    throw new Error('Invalid storage key.');
  }

  const baseUrl = process.env.SUPABASE_URL!.trim().replace(/\/+$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();

  const res = await fetch(
    `${baseUrl}/storage/v1/object/sign/${encodeURIComponent(bucket)}/${cleanKey}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    }
  );

  if (!res.ok) {
    throw new Error(`Failed to sign resume download URL (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as { signedURL?: string };
  if (!data.signedURL) {
    throw new Error('Supabase Storage did not return a signed URL.');
  }
  return data.signedURL.startsWith('http')
    ? data.signedURL
    : `${baseUrl}/storage/v1${data.signedURL}`;
}

import { getDb } from '../index';
import { users } from '../schema';
import type { AuthenticatedUser } from '@/lib/auth-user';

export function deriveDisplayName(email: string, fallbackName?: string | null): string {
  const cleanFallback = fallbackName?.trim();
  if (cleanFallback && cleanFallback.length >= 2) return cleanFallback.slice(0, 80);

  const localPart = email.split('@')[0]?.trim() || 'Student';
  const pretty = localPart
    .replace(/[._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!pretty) return 'Student';
  return pretty
    .split(' ')
    .map((w) => (w ? `${w[0].toUpperCase()}${w.slice(1)}` : ''))
    .join(' ')
    .slice(0, 80);
}

/**
 * Ensures a matching row exists in public.users for an authenticated user
 * (Supabase Auth or HMAC session) before writing FK-constrained rows
 * (applications, candidate_profiles, opportunity_votes, resume_documents).
 */
export async function ensureAppUserExists(
  user: Pick<AuthenticatedUser, 'userId' | 'email' | 'role'>,
  displayName?: string | null
): Promise<void> {
  const db = getDb();
  await db
    .insert(users)
    .values({
      id: user.userId,
      email: user.email,
      displayName: deriveDisplayName(user.email, displayName),
      role: user.role,
    })
    .onConflictDoNothing({ target: users.id });
}

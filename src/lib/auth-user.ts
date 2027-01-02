import { getSessionFromRequest, type UserRole } from '@/lib/auth';
import { isSupabaseAuthConfigured } from '@/lib/supabase/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  role: UserRole;
  provider: 'hmac' | 'supabase';
}

function parseTrustedRole(raw: unknown): UserRole {
  if (raw === 'founder' || raw === 'tpo' || raw === 'admin' || raw === 'student') {
    return raw;
  }
  return 'student';
}

/**
 * Resolves the authenticated caller across BOTH:
 * 1. Signed HMAC session cookies / Bearer tokens (`src/lib/auth.ts`)
 * 2. Supabase SSR Auth sessions (`@supabase/ssr` `getUser()`, validating JWT server-side)
 *
 * Security note: Role is read strictly from server-controlled `app_metadata`,
 * never from client-editable `user_metadata`.
 */
export async function getAuthenticatedUser(
  request: Request
): Promise<AuthenticatedUser | null> {
  const hmacSession = getSessionFromRequest(request);
  if (hmacSession) {
    return {
      userId: hmacSession.userId,
      email: hmacSession.email,
      role: hmacSession.role,
      provider: 'hmac',
    };
  }

  if (!isSupabaseAuthConfigured()) {
    return null;
  }

  // Fast path: skip Supabase network round-trip when the request has no Supabase auth cookie.
  const cookieHeader = request.headers.get('cookie') ?? '';
  if (!/\bsb-[a-z0-9-]+-auth-token/i.test(cookieHeader)) {
    return null;
  }

  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return null;

    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || !data.user.email) {
      return null;
    }

    const appMeta = data.user.app_metadata as Record<string, unknown> | undefined;
    return {
      userId: data.user.id,
      email: data.user.email,
      role: parseTrustedRole(appMeta?.role),
      provider: 'supabase',
    };
  } catch {
    return null;
  }
}

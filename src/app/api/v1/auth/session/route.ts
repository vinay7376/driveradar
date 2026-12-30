import { NextResponse } from 'next/server';
import { isAuthConfigured } from '@/lib/auth';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { isSupabaseAuthConfigured } from '@/lib/supabase/env';

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  return NextResponse.json(
    {
      authenticated: user !== null,
      authConfigured: isAuthConfigured() || isSupabaseAuthConfigured(),
      supabaseAuthConfigured: isSupabaseAuthConfigured(),
      user: user
        ? {
            userId: user.userId,
            email: user.email,
            role: user.role,
            provider: user.provider,
          }
        : null,
    },
    { status: 200 }
  );
}

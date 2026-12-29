'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getSupabasePublicEnv } from './env';

export function createSupabaseBrowserClient() {
  const env = getSupabasePublicEnv();
  if (!env) {
    throw new Error(
      'Supabase Auth is not configured (set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY).'
    );
  }
  return createBrowserClient(env.url, env.anonKey);
}

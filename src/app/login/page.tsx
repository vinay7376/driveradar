import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginCard } from '@/components/LoginCard';
import { isSupabaseAuthConfigured, sanitizeNextPath } from '@/lib/supabase/env';

export const metadata: Metadata = {
  title: 'Sign In — DriveRadar',
  description: 'Sign in with Google or Magic Link OTP to sync your DriveRadar career vault.',
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next, '/');
  const errorMsg =
    params.error === 'auth_callback_failed'
      ? 'Sign-in link expired or failed verification. Please try again.'
      : undefined;

  return (
    <LoginCard
      configured={isSupabaseAuthConfigured()}
      nextPath={nextPath}
      initialError={errorMsg}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)] flex items-center justify-center p-4">
      <Suspense
        fallback={
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-6 text-xs text-[var(--fg-subtle)]">
            Loading sign-in...
          </div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

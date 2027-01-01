'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function LoginCard({
  configured,
  nextPath,
  initialError,
}: {
  configured: boolean;
  nextPath: string;
  initialError?: string;
}) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(initialError ?? '');

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/confirm?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (otpError) {
        setError(otpError.message);
        return;
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send magic link.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthError) {
        const msg = oauthError.message || '';
        setError(
          /not enabled|unsupported provider/i.test(msg)
            ? 'Google Sign-In is not enabled in Supabase Dashboard yet. Use Email Magic Link below, or enable Google under Supabase → Auth → Providers.'
            : msg
        );
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-6 space-y-5 shadow-sm">
      <div className="space-y-1.5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to DriveRadar
        </Link>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)] pt-2">
          <ShieldCheck className="w-4 h-4" />
          Supabase Auth (Google + Magic Link)
        </div>
        <h1 className="text-xl font-bold tracking-tight">Sign in to DriveRadar</h1>
        <p className="text-xs text-[var(--fg-subtle)]">
          Sync your Master Profile, tailored resumes, and application snapshots securely across devices.
        </p>
      </div>

      {!configured ? (
        <div className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-1.5 text-xs text-[var(--fg-muted)]">
          <div className="font-semibold text-[var(--fg)]">Cloud Auth Setup Pending</div>
          <p className="leading-relaxed">
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> on
            Vercel (or <code>.env.local</code>) to enable live Google OAuth and Magic Link sign-in.
            Meanwhile, Local Mode continues working on{' '}
            <Link href="/" className="text-[var(--brand)] hover:underline">
              the main Radar
            </Link>
            .
          </p>
        </div>
      ) : sent ? (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5 text-xs">
          <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--success)]">
            <CheckCircle2 className="w-4 h-4" />
            Magic link sent!
          </div>
          <p className="text-[var(--fg-muted)]">
            Check <strong>{email}</strong> (and Spam folder) and click the sign-in link to continue to DriveRadar.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleLogin}
            className="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-muted)] text-xs font-semibold transition disabled:opacity-60"
          >
            Continue with Google
          </button>

          <div className="flex items-center gap-2 text-[11px] text-[var(--fg-subtle)]">
            <div className="h-px flex-1 bg-[var(--border)]" />
            OR
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <form onSubmit={handleMagicLink} className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span className="text-[var(--fg-subtle)] font-medium">College / Personal Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition disabled:opacity-60"
            >
              <Mail className="w-3.5 h-3.5" />
              {loading ? 'Sending...' : 'Send Magic Link'}
            </button>
          </form>
        </div>
      )}

      {error && (
        <div className="text-xs px-3 py-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]">
          {error}
        </div>
      )}

      <p className="text-[11px] text-[var(--fg-subtle)] text-center">
        By continuing, you agree to our{' '}
        <Link href="/terms" className="text-[var(--brand)] hover:underline">Terms</Link>
        {' & '}
        <Link href="/privacy" className="text-[var(--brand)] hover:underline">Privacy Policy</Link>.
      </p>
    </div>
  );
}

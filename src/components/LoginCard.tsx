'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Mail, Radar, ShieldCheck } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { getSupabasePublicEnv } from '@/lib/supabase/env';

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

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
  const [googleLoading, setGoogleLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(initialError ?? '');

  // Check Supabase /auth/v1/settings so users never get redirected to a raw 400 JSON page
  useEffect(() => {
    if (!configured) return;
    const pub = getSupabasePublicEnv();
    if (!pub) return;
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    fetch(`${pub.url.replace(/\/+$/, '')}/auth/v1/settings`, {
      headers: { apikey: pub.anonKey },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { external?: { google?: boolean } } | null) => {
        if (!active || !data?.external) return;
        setGoogleEnabled(Boolean(data.external.google));
      })
      .catch(() => {
        // Leave null (allow click) if settings probe fails or times out
      })
      .finally(() => {
        window.clearTimeout(timer);
      });
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [configured]);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    setEmailLoading(true);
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
      setEmailLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (googleEnabled === false) {
      setError(
        'Google Sign-In is currently disabled in Supabase Dashboard. Please sign in with Email Magic Link below (or enable Google in Supabase → Auth → Providers).'
      );
      return;
    }
    setGoogleLoading(true);
    setError('');
    try {
      const supabase = createSupabaseBrowserClient();
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          skipBrowserRedirect: true,
        },
      });
      if (oauthError) {
        setError(
          /not enabled|unsupported provider/i.test(oauthError.message)
            ? 'Google Sign-In is not enabled in Supabase Dashboard yet. Use Email Magic Link below.'
            : oauthError.message
        );
        setGoogleLoading(false);
        return;
      }
      if (data?.url) {
        window.location.assign(data.url);
      } else {
        setError('Unable to start Google sign-in.');
        setGoogleLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Google sign-in.');
      setGoogleLoading(false);
    }
  };

  const busy = googleLoading || emailLoading;

  return (
    <div className="w-full max-w-md card-elevated rounded-2xl p-6 sm:p-7 space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to DriveRadar
          </Link>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--brand)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Secure Sign-In
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shrink-0 shadow-sm">
            <Radar className="w-4.5 h-4.5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight leading-tight">Sign in to DriveRadar</h1>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
              Sync your profile, tailored resumes &amp; tracker across devices.
            </p>
          </div>
        </div>
      </div>

      {!configured ? (
        <div className="p-3.5 rounded-xl bg-[var(--surface-muted)] border border-[var(--border)] space-y-1.5 text-xs text-[var(--fg-muted)]">
          <div className="font-semibold text-[var(--fg)]">Cloud Auth Setup Pending</div>
          <p className="leading-relaxed">
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> on
            Vercel to enable sign-in. Meanwhile, you can keep using{' '}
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
          <p className="text-[var(--fg-muted)] leading-relaxed">
            Check <strong>{email}</strong> (and Spam/Promotions folder) and click the sign-in link to enter DriveRadar.
          </p>
          <button
            type="button"
            onClick={() => setSent(false)}
            className="text-[var(--brand)] font-semibold hover:underline pt-1"
          >
            Use a different email
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <button
              type="button"
              disabled={busy || googleEnabled === false}
              onClick={handleGoogleLogin}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)] text-xs font-semibold transition disabled:opacity-55 disabled:cursor-not-allowed shadow-sm"
            >
              <GoogleLogo />
              {googleLoading ? 'Redirecting to Google...' : 'Continue with Google'}
            </button>
            {googleEnabled === false && (
              <p className="text-[11px] text-[var(--fg-subtle)] text-center leading-snug">
                Google OAuth is turned off in Supabase right now — use{' '}
                <span className="font-semibold text-[var(--fg-muted)]">Email Magic Link</span> below to sign in instantly.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-[11px] text-[var(--fg-subtle)]">
            <div className="h-px flex-1 bg-[var(--border)]" />
            OR
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <form onSubmit={handleMagicLink} className="space-y-3">
            <label className="block space-y-1.5 text-xs">
              <span className="text-[var(--fg-muted)] font-medium">College / Personal Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/20 transition"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              <Mail className="w-3.5 h-3.5" />
              {emailLoading ? 'Sending Magic Link...' : 'Send Magic Link'}
            </button>
          </form>
        </div>
      )}

      {error && (
        <div className="text-xs px-3.5 py-2.5 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)] leading-relaxed">
          {error}
        </div>
      )}

      <p className="text-[11px] text-[var(--fg-subtle)] text-center">
        By continuing, you agree to our{' '}
        <Link href="/terms" className="text-[var(--brand)] hover:underline">
          Terms
        </Link>
        {' & '}
        <Link href="/privacy" className="text-[var(--brand)] hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

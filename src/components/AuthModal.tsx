'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Cloud, LogOut, ShieldCheck, Sparkles, User, X } from 'lucide-react';

interface SessionState {
  loading: boolean;
  authenticated: boolean;
  user: { userId: string; email: string; role: string } | null;
  error?: string;
}

export function AuthModal({
  onClose,
  onToast,
  initialAuthenticated = false,
}: {
  onClose: () => void;
  onToast: (msg: string) => void;
  initialAuthenticated?: boolean;
}) {
  const [state, setState] = useState<SessionState>({
    loading: initialAuthenticated,
    authenticated: initialAuthenticated,
    user: null,
  });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);

    async function load() {
      try {
        const sessRes = await fetch('/api/v1/auth/session', {
          signal: controller.signal,
          cache: 'no-store',
        });
        const sess = (sessRes.ok ? await sessRes.json() : {}) as {
          authenticated?: boolean;
          user?: { userId: string; email: string; role: string } | null;
        };
        if (!active) return;
        setState({
          loading: false,
          authenticated: Boolean(sess.authenticated),
          user: sess.user ?? null,
        });
      } catch {
        if (!active) return;
        setState((prev) => ({
          loading: false,
          authenticated: prev.authenticated,
          user: prev.user,
          error: 'Could not verify your session right now. Your local data is still safe.',
        }));
      } finally {
        window.clearTimeout(timer);
      }
    }
    void load();
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await Promise.allSettled([
        fetch('/auth/signout', { method: 'POST', redirect: 'manual' }),
        fetch('/api/v1/auth/logout', { method: 'POST' }),
      ]);
      setState((prev) => ({ ...prev, authenticated: false, user: null }));
      onToast('Signed out cleanly.');
    } catch {
      onToast('Could not complete sign-out request.');
    }
  };

  const initials = state.user?.email
    ? state.user.email.slice(0, 2).toUpperCase()
    : 'DR';

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="DriveRadar Account"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--brand)]">
              <Sparkles className="w-3 h-3" />
              DriveRadar Account
            </div>
            <h3 className="text-lg font-bold tracking-tight mt-0.5">
              {state.authenticated ? 'Your Account' : 'Sync Your Career Workspace'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--fg-subtle)] transition"
            aria-label="Close account modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 text-xs">
          {state.loading && state.authenticated && !state.user ? (
            <div className="py-6 flex flex-col items-center justify-center gap-2 text-[var(--fg-subtle)]">
              <div className="w-7 h-7 rounded-full border-2 border-[var(--brand)]/30 border-t-[var(--brand)] animate-spin" />
              <span>Loading your account…</span>
            </div>
          ) : state.authenticated && state.user ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                <div className="w-12 h-12 rounded-2xl bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center font-bold text-sm shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate">{state.user.email}</div>
                  <div className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-[var(--success)]">
                    <Cloud className="w-3.5 h-3.5" />
                    Cloud Sync Active
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[var(--surface-muted)]/50 border border-[var(--border)]">
                  <div className="text-[var(--fg-subtle)]">Resume Vault</div>
                  <div className="font-semibold mt-0.5 text-[var(--fg)]">Private &amp; Encrypted</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)]/50 border border-[var(--border)]">
                  <div className="text-[var(--fg-subtle)]">Saved Tracker</div>
                  <div className="font-semibold mt-0.5 text-[var(--fg)]">Synced to Cloud</div>
                </div>
              </div>

              <button
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger)]/10 font-semibold transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--brand-soft)]/25 border border-[var(--brand)]/25">
                <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-semibold text-[var(--fg)] text-sm">You&apos;re browsing as Guest</div>
                  <div className="text-[var(--fg-muted)] mt-0.5">
                    Sign in free to back up your profile, resumes &amp; applications.
                  </div>
                </div>
              </div>

              <ul className="space-y-2 text-[var(--fg-muted)]">
                {[
                  'Sync your Master Profile & skills across desktop and phone',
                  'Store private tailored PDF resumes in your personal vault',
                  'Keep your Tracker, OA deadlines & notes backed up safely',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>

              {state.error && (
                <p className="text-[var(--warning)] bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">
                  {state.error}
                </p>
              )}

              <Link
                href="/login"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold shadow-sm transition"
              >
                Continue to Sign In
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--fg-subtle)]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--success)]" />
              Private &amp; DPDP-ready
            </span>
            <Link href="/privacy" onClick={onClose} className="hover:text-[var(--brand)] transition">
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

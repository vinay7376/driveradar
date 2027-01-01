'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CheckCircle2, Database, LogOut, ShieldCheck, User, X } from 'lucide-react';

interface SessionState {
  loading: boolean;
  authenticated: boolean;
  authConfigured: boolean;
  supabaseAuthConfigured: boolean;
  dbConfigured: boolean;
  storageConfigured: boolean;
  aiProviderConfigured: boolean;
  user: { userId: string; email: string; role: string } | null;
  error?: string;
}

export function AuthModal({
  onClose,
  onToast,
}: {
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [state, setState] = useState<SessionState>({
    loading: true,
    authenticated: false,
    authConfigured: false,
    supabaseAuthConfigured: false,
    dbConfigured: false,
    storageConfigured: false,
    aiProviderConfigured: false,
    user: null,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [sessRes, healthRes] = await Promise.all([
          fetch('/api/v1/auth/session'),
          fetch('/api/health'),
        ]);
        const sess = (sessRes.ok ? await sessRes.json() : {}) as {
          authenticated?: boolean;
          authConfigured?: boolean;
          user?: { userId: string; email: string; role: string } | null;
        };
        const health = (healthRes.ok ? await healthRes.json() : {}) as {
          dbConfigured?: boolean;
          supabaseAuthConfigured?: boolean;
          storageConfigured?: boolean;
          aiProviderConfigured?: boolean;
        };
        if (!active) return;
        setState({
          loading: false,
          authenticated: Boolean(sess.authenticated),
          authConfigured: Boolean(sess.authConfigured),
          supabaseAuthConfigured: Boolean(health.supabaseAuthConfigured),
          dbConfigured: Boolean(health.dbConfigured),
          storageConfigured: Boolean(health.storageConfigured),
          aiProviderConfigured: Boolean(health.aiProviderConfigured),
          user: sess.user ?? null,
        });
      } catch {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: 'Could not reach session/health API (running in Local Mode).',
        }));
      }
    }
    load();
    return () => {
      active = false;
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

  const rows: Array<[string, boolean]> = [
    ['Supabase Auth (Google + Magic Link)', state.supabaseAuthConfigured],
    ['Supabase PostgreSQL (DATABASE_URL)', state.dbConfigured],
    ['Resume Storage (private bucket)', state.storageConfigured],
    ['Live AI Tailoring (Gemini)', state.aiProviderConfigured],
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Account &amp; Cloud Status
            </div>
            <h3 className="text-base font-bold mt-0.5">
              {state.authenticated ? 'Signed In' : 'Local Mode Active'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]" aria-label="Close account modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        {state.loading ? (
          <div className="text-xs text-[var(--fg-subtle)] py-3">Checking session &amp; cloud readiness...</div>
        ) : state.authenticated && state.user ? (
          <div className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] space-y-2 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <User className="w-4 h-4 text-[var(--brand)]" />
              {state.user.email}
            </div>
            <div className="text-[var(--fg-subtle)]">
              Role: <span className="uppercase font-mono text-[var(--fg)]">{state.user.role}</span>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--danger)]/40 text-[var(--danger)] hover:bg-[var(--danger)]/10 font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)] space-y-1.5 text-xs text-[var(--fg-muted)]">
            <div className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[var(--brand)]" />
              {state.supabaseAuthConfigured && state.dbConfigured
                ? 'Cloud Ready — Not Signed In'
                : 'Browser-local vault active'}
            </div>
            <p className="leading-relaxed">
              {state.supabaseAuthConfigured && state.dbConfigured
                ? 'All backend services are online. Sign in to sync your Master Profile, private resumes, and tracker across devices.'
                : 'Your Master Profile, tracker snapshots, and checklist stay saved safely in this browser until cloud auth and database are configured.'}
            </p>
            {state.error && <p className="text-[var(--warning)]">{state.error}</p>}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-xs font-semibold">Backend Readiness Check</div>
          <div className="space-y-1 text-xs">
            {rows.map(([label, ready]) => (
              <div
                key={label}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
              >
                <span className="text-[var(--fg-muted)]">{label}</span>
                <span
                  className={`inline-flex items-center gap-1 font-mono font-semibold ${
                    ready ? 'text-[var(--success)]' : 'text-[var(--fg-subtle)]'
                  }`}
                >
                  {ready && <CheckCircle2 className="w-3 h-3" />}
                  {ready ? 'READY' : 'UNSET'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-[var(--border)] flex justify-end gap-2">
          {!state.authenticated && (
            <Link
              href="/login"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-[var(--brand)] text-[var(--brand)] hover:bg-[var(--brand-soft)]/40 text-xs font-semibold"
            >
              Open Sign-In Page
            </Link>
          )}
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

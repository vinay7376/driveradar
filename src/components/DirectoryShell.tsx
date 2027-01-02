import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Radar, Send } from 'lucide-react';
import { SiteFooter } from './SiteFooter';

export type DirectorySectionKey = 'walk-ins' | 'cities' | 'companies' | 'roles';

interface DirectoryShellProps {
  active: DirectorySectionKey;
  eyebrow: ReactNode;
  title: string;
  description: string;
  badge?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS: { key: DirectorySectionKey; label: string; href: string }[] = [
  { key: 'walk-ins', label: 'Walk-Ins', href: '/walk-ins' },
  { key: 'cities', label: 'Cities', href: '/city/bengaluru' },
  { key: 'companies', label: 'Companies', href: '/companies' },
  { key: 'roles', label: 'Roles', href: '/roles' },
];

export function DirectoryShell({
  active,
  eyebrow,
  title,
  description,
  badge,
  children,
}: DirectoryShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--fg)]">
      {/* Persistent Glass Navbar */}
      <header className="glass-header sticky top-0 z-30 border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-8 h-8 rounded-xl bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Radar className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight">DriveRadar</div>
              <div className="hidden sm:block text-[10px] text-[var(--fg-subtle)]">
                77 Live Verified Sources
              </div>
            </div>
          </Link>

          <nav aria-label="Directory navigation" className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    isActive
                      ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://t.me/driveradar_jobs_live"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)] text-xs font-medium transition"
            >
              <Send className="w-3.5 h-3.5 text-[var(--brand)]" />
              Alerts
            </a>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Live Radar</span>
              <span className="sm:hidden">App</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {/* App-grade Hero Card */}
          <section className="card-elevated rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[var(--surface)] via-[var(--surface)] to-[var(--brand-soft)]/25 border border-[var(--border)]">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-[11px] font-semibold">
                  {eyebrow}
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{title}</h1>
                <p className="text-xs sm:text-sm text-[var(--fg-muted)] leading-relaxed">
                  {description}
                </p>
              </div>
              {badge && <div className="shrink-0">{badge}</div>}
            </div>
          </section>

          {children}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

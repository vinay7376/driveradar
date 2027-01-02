import Link from 'next/link';
import { Radar, Send } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--surface)]/70 backdrop-blur-sm">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          {/* Brand */}
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] flex items-center justify-center shrink-0 mt-0.5">
              <Radar className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-[var(--fg)]">DriveRadar</div>
              <p className="text-xs text-[var(--fg-subtle)]">
                India&apos;s live tech &amp; campus radar · 77 verified sources · Zero spam
              </p>
            </div>
          </div>

          {/* Compact Navigation Links */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--fg-subtle)]"
          >
            <Link href="/companies" className="hover:text-[var(--fg)] transition">
              Companies
            </Link>
            <Link href="/roles" className="hover:text-[var(--fg)] transition">
              Roles
            </Link>
            <Link href="/walk-ins" className="hover:text-[var(--fg)] transition">
              Walk-Ins
            </Link>
            <Link href="/city/bengaluru" className="hover:text-[var(--fg)] transition">
              Bengaluru
            </Link>
            <Link href="/city/hyderabad" className="hover:text-[var(--fg)] transition">
              Hyderabad
            </Link>
            <Link href="/privacy" className="hover:text-[var(--fg)] transition">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[var(--fg)] transition">
              Terms
            </Link>
            <a
              href="https://t.me/driveradar_jobs_live"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[var(--brand)] hover:opacity-80 font-medium transition"
            >
              <Send className="w-3 h-3" />
              Telegram Alerts
            </a>
          </nav>
        </div>

        <div className="mt-4 pt-4 border-t border-[var(--border)]/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-[var(--fg-subtle)]">
          <span>© 2027 DriveRadar. Direct official ATS &amp; public remote job feeds.</span>
          <span>No paid placement traps · Local-first + encrypted cloud sync</span>
        </div>
      </div>
    </footer>
  );
}

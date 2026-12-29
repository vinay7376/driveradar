import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, FileText } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Terms of Service — DriveRadar',
  description:
    'Terms of use for DriveRadar, including truthful resume responsibility, opportunity verification disclaimers, and human-in-the-loop applications.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fg-muted)] hover:text-[var(--fg)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to DriveRadar
          </Link>
          <Link href="/privacy" className="text-xs font-semibold text-[var(--brand)] hover:underline">
            Privacy Policy →
          </Link>
        </div>

        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
            <FileText className="w-4 h-4" />
            Usage Terms
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Terms of Service</h1>
          <p className="text-xs text-[var(--fg-subtle)]">Last updated: December 29, 2026</p>
        </header>

        <section className="space-y-4 text-sm text-[var(--fg-muted)] leading-relaxed">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">1. Purpose &amp; Human-in-the-Loop Use</h2>
            <p>
              DriveRadar is a career discovery, resume tailoring, and application tracking assistant for students,
              freshers, startups, and recruiters. You remain responsible for reviewing every tailored resume,
              email draft, and autofilled form before clicking Submit on an employer&apos;s official portal.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">2. No Guaranteed Interviews or Offers</h2>
            <p>
              DriveRadar improves application speed, relevance, and ATS alignment, and surfaces community-flagged
              traps. However, hiring decisions, shortlists, OAs, and offers are controlled solely by employers — we
              do not guarantee interviews or job placement outcomes.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">3. Opportunity Sources &amp; Accuracy</h2>
            <p>
              Listings combine public ATS JSON APIs (Greenhouse, Lever, Ashby), founder/community submissions, and
              seeded demo snapshots. Always verify final eligibility, venue timing, compensation, and official
              domain URLs before attending a walk-in drive or submitting personal documents.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">4. Acceptable Use</h2>
            <p>
              Do not post fraudulent jobs, BPO/sales traps disguised as software engineering roles, malicious URLs,
              or scrape/abuse DriveRadar endpoints. Community-flagged traps and abusive submissions may be removed
              without notice.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

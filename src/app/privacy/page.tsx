import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Privacy Policy — DriveRadar',
  description:
    'How DriveRadar handles student profile data, resumes, Chrome Extension autofill storage, and India DPDP Act export/deletion rights.',
};

export default function PrivacyPolicyPage() {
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
          <Link href="/terms" className="text-xs font-semibold text-[var(--brand)] hover:underline">
            Terms of Service →
          </Link>
        </div>

        <header className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand)]">
            <ShieldCheck className="w-4 h-4" />
            India DPDP Act Ready
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-xs text-[var(--fg-subtle)]">Last updated: December 29, 2026</p>
        </header>

        <section className="space-y-4 text-sm text-[var(--fg-muted)] leading-relaxed">
          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">1. Data We Collect &amp; Where It Lives</h2>
            <p>
              In local/beta mode, your Master Profile, skills, projects, tracker snapshots, and prep checklist are
              stored strictly inside your browser&apos;s <code>localStorage</code> (and in <code>chrome.storage.local</code>{' '}
              if you use the DriveRadar MV3 extension). When cloud accounts are enabled on a deployment with{' '}
              <code>DATABASE_URL</code>, data is persisted securely in PostgreSQL (Supabase Mumbai{' '}
              <code>ap-south-1</code>).
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">2. Resume Upload &amp; AI Tailoring</h2>
            <p>
              Uploaded resumes (<code>.pdf</code>, <code>.docx</code>, <code>.txt</code>, <code>.md</code>) are
              validated (size limit 5 MB, extension and magic-byte checks) and parsed to extract structured profile
              fields for your review before merging. We never invent skills or alter factual history during tailoring.
              If a server configures <code>GEMINI_API_KEY</code>, only the minimum JD/profile context required for
              phrasing suggestions is sent to the AI provider.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">3. Chrome Extension Permissions</h2>
            <p>
              The DriveRadar Co-Pilot MV3 extension requests only <code>activeTab</code>, <code>scripting</code>,
              and <code>storage</code> permissions. It runs strictly when you click <strong>1-Click Autofill</strong>{' '}
              on supported ATS portals (Greenhouse, Lever, Ashby, Workday, Google Forms) and never submits an
              application automatically.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">4. Your Rights (Export &amp; Deletion)</h2>
            <p>
              Under India&apos;s Digital Personal Data Protection (DPDP) Act, you can export your complete profile,
              tracker snapshots, and checklist as JSON or permanently wipe all local data anytime inside{' '}
              <strong>Master Profile → Privacy &amp; Data Controls</strong>.
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-4 space-y-2">
            <h2 className="text-sm font-semibold text-[var(--fg)]">5. What We Never Do</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>We never sell student personal data or resumes to brokers or third-party agencies.</li>
              <li>We never bypass logins, CAPTCHAs, or private portals on your behalf.</li>
              <li>We never submit job applications without your explicit manual review and click.</li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}

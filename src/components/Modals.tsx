'use client';

import { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, ShieldCheck, X, Zap } from 'lucide-react';
import { evaluateEligibility } from '@/lib/eligibility';
import { computeJobMatch } from '@/lib/matcher';
import { parseRawJobPost } from '@/lib/parser';
import { isSafeHttpUrl, type JobOpportunity, type MasterProfile, type TrackerEntry } from '@/lib/types';

/* ---------- Job Detail Modal ---------- */
export function JobDetailModal({
  job,
  profile,
  onClose,
  onTailor,
  onAutofill,
}: {
  job: JobOpportunity;
  profile: MasterProfile;
  onClose: () => void;
  onTailor: (jobId: string) => void;
  onAutofill: (job: JobOpportunity) => void;
}) {
  const match = computeJobMatch(job, profile);
  const eligibility = evaluateEligibility(job, profile);
  const [linkStatus, setLinkStatus] = useState<{
    checking: boolean;
    alive?: boolean;
    reason?: string;
  }>({ checking: false });

  const handleCheckLink = async () => {
    if (!job.applyUrl) return;
    setLinkStatus({ checking: true });
    try {
      const res = await fetch('/api/check-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: job.applyUrl }),
      });
      const data = (await res.json().catch(() => null)) as {
        alive?: boolean;
        reason?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        setLinkStatus({
          checking: false,
          alive: false,
          reason: data?.error ?? `Check failed (HTTP ${res.status})`,
        });
        return;
      }
      setLinkStatus({
        checking: false,
        alive: Boolean(data?.alive),
        reason: data?.reason ?? 'Checked',
      });
    } catch {
      setLinkStatus({
        checking: false,
        alive: false,
        reason: 'Could not reach link checker right now.',
      });
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-[var(--fg-subtle)]">
              {job.company} · {job.source} · {job.postedAgo}
            </div>
            <h3 className="text-base font-bold mt-0.5">{job.role}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono">{job.ctc}</span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
            {job.city} ({job.workMode})
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
            Batch {job.batch.join(', ')}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-mono font-semibold">
            {match.score}% Match
          </span>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] space-y-2 text-xs">
          <div className="font-semibold">
            Eligibility Explanation:{' '}
            <span className={eligibility.status === 'eligible' ? 'text-[var(--success)]' : eligibility.status === 'check' ? 'text-[var(--warning)]' : 'text-[var(--danger)]'}>
              {eligibility.status === 'eligible' ? 'Eligible' : eligibility.status === 'check' ? 'Check Details' : 'Not Eligible'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {eligibility.checks.map((c) => (
              <div key={c.label} className="text-[var(--fg-muted)]">
                <span className={c.passed ? 'text-[var(--success)] font-semibold' : 'text-[var(--warning)] font-semibold'}>
                  {c.passed ? '✓' : '!'}{' '}
                </span>
                <strong>{c.label}:</strong> {c.detail}
              </div>
            ))}
          </div>
        </div>

        {job.category === 'walkin' && (
          <div className="p-3 rounded-lg bg-[var(--surface-muted)] text-xs space-y-1">
            <div><strong>Drive Date:</strong> {job.driveDate}</div>
            <div><strong>Venue:</strong> {job.venue}</div>
            <div><strong>Documents:</strong> {job.docs}</div>
          </div>
        )}

        <div className="text-xs space-y-1">
          <div className="font-semibold">Role Description</div>
          <p className="text-[var(--fg-muted)] leading-relaxed">{job.description}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <div className="font-semibold text-[var(--success)] mb-1">Matched ({match.matched.length})</div>
            <div className="flex flex-wrap gap-1">
              {match.matched.map((s) => (
                <span key={s} className="px-2 py-0.5 rounded bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]">
                  ✓ {s}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="font-semibold text-[var(--warning)] mb-1">Missing / Prep Gap ({match.missing.length})</div>
            <div className="flex flex-wrap gap-1">
              {match.missing.map((s) => (
                <span key={s} className="px-2 py-0.5 rounded border border-[var(--warning)] text-[var(--warning)]">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>

        {linkStatus.reason && (
          <div
            className={`text-xs px-3 py-2 rounded-lg border ${
              linkStatus.alive
                ? 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]'
                : 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            Link Check: <strong>{linkStatus.reason}</strong>
          </div>
        )}

        <div className="pt-3 border-t border-[var(--border)] flex flex-wrap justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs">
            Close
          </button>
          {job.applyUrl && isSafeHttpUrl(job.applyUrl) && (
            <>
              <button
                onClick={handleCheckLink}
                disabled={linkStatus.checking}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium disabled:opacity-60"
              >
                {linkStatus.checking ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
                {linkStatus.checking ? 'Checking...' : 'Check Link'}
              </button>
              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--brand)] text-[var(--brand)] hover:bg-[var(--brand-soft)]/40 text-xs font-semibold"
              >
                Open Official Portal
                <ExternalLink className="w-3 h-3" />
              </a>
            </>
          )}
          <button
            onClick={() => {
              onClose();
              onAutofill(job);
            }}
            className="px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
          >
            1-Click Autofill
          </button>
          <button
            onClick={() => {
              onClose();
              onTailor(job.id);
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold"
          >
            Tailor Resume & Email
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Smart Paste Modal (calls real POST /api/parse) ---------- */
export function SmartPasteModal({
  onClose,
  onParsed,
}: {
  onClose: () => void;
  onParsed: (job: JobOpportunity, usedFallback: boolean) => void;
}) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleParse = async () => {
    setError('');
    if (text.trim().length < 10) {
      setError('Please paste at least 10 characters of a job post or JD.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: text }),
      });
      const rawBody = await res.text();
      let data: { job?: JobOpportunity; error?: string } | null = null;
      try {
        data = JSON.parse(rawBody) as { job?: JobOpportunity; error?: string };
      } catch {
        data = null;
      }

      if (res.ok && data?.job) {
        onParsed(data.job, false);
        onClose();
        return;
      }

      if (res.status === 400 && data?.error) {
        setError(data.error);
        return;
      }

      // Graceful local fallback using the exact same Zod-validated shared parser
      // if a sandbox/offline proxy blocks POST requests with 403 or non-JSON.
      const localJob = parseRawJobPost(text);
      onParsed(localJob, true);
      onClose();
    } catch {
      try {
        onParsed(parseRawJobPost(text), true);
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to parse job post.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Smart Paste Parser (Live /api/parse)</h3>
            <p className="text-xs text-[var(--fg-subtle)]">
              Paste any JD, WhatsApp walk-in message, or startup founder tweet.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            onClick={() =>
              setText(
                `MegaWalkIn Alert - PulseStack Systems\nHiring Software Engineer Trainee (2026 / 2025 Batch)\nVenue: HITEC City, Hyderabad - Building 9\nCTC: 6.5 - 9 LPA\nSkills: C++, DSA, React, PostgreSQL, Docker\nBring 2 printed resumes + laptop. Email: drives@pulsestack.in`
              )
            }
            className="px-2.5 py-1 rounded-md border border-[var(--border)] hover:bg-[var(--surface-muted)]"
          >
            Sample WhatsApp Walk-In
          </button>
          <button
            onClick={() =>
              setText(
                `ScaleTiny AI (6 employees, Seed)\nWe are hiring a Founding Backend Engineer (Remote) for 2026 batch.\nCTC: 12-16 LPA\nNeed strong Node.js, TypeScript, PostgreSQL, Redis, REST APIs.\nEmail founder directly: arjun@scaletiny.ai`
              )
            }
            className="px-2.5 py-1 rounded-md border border-[var(--border)] hover:bg-[var(--surface-muted)]"
          >
            Sample Startup Post
          </button>
          <button
            onClick={() =>
              setText(`VoiceStar Walk-In Drive\nHiring IT Associate - International Voice Process / Telecaller in Chennai\nBring resume.`)
            }
            className="px-2.5 py-1 rounded-md border border-[var(--border)] hover:bg-[var(--surface-muted)]"
          >
            Test BPO Trap Filter
          </button>
        </div>

        <textarea
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste raw job description or message here..."
          className="w-full px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs font-mono focus:outline-none focus:border-[var(--brand)]"
        />

        {error && <div className="text-xs text-[var(--danger)]">{error}</div>}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs">
            Cancel
          </button>
          <button
            disabled={loading}
            onClick={handleParse}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] text-xs font-semibold disabled:opacity-60"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Parse & Add to Radar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Simulated 1-Click Chrome Autofill ---------- */
export function AutofillModal({
  job,
  profile,
  onClose,
  onSubmitTracked,
}: {
  job: JobOpportunity;
  profile: MasterProfile;
  onClose: () => void;
  onSubmitTracked: (entry: TrackerEntry) => void;
}) {
  const [filledCount, setFilledCount] = useState(0);
  const [filling, setFilling] = useState(false);

  const fields = [
    ['Full Name', profile.name],
    ['Email', profile.email],
    ['Phone', profile.phone],
    ['Current City', profile.city],
    ['College & Degree', profile.college],
    ['Batch & CGPA', `Batch ${profile.batch} · ${profile.cgpa}`],
    ['GitHub / LinkedIn', `${profile.github} | ${profile.linkedin}`],
    ['Tailored Resume PDF', `${profile.name.replace(/\s+/g, '_')}_${job.company.replace(/\s+/g, '')}_ATS.pdf`],
  ];

  const startAutofill = () => {
    setFilling(true);
    setFilledCount(0);
    fields.forEach((_, idx) => {
      setTimeout(() => {
        setFilledCount(idx + 1);
        if (idx === fields.length - 1) setFilling(false);
      }, (idx + 1) * 140);
    });
  };

  const handleConfirm = () => {
    const match = computeJobMatch(job, profile);
    onSubmitTracked({
      id: `t_${Date.now()}`,
      jobId: job.id,
      company: job.company,
      role: job.role,
      status: 'applied',
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      matchScore: match.score,
      selectedProjectIds: profile.projects.slice(0, 2).map((p) => p.id),
      channel: `Simulated Co-Pilot (${job.source})`,
      jdSnapshot: job.description,
      emailSnapshot: `1-click autofilled ${fields.length} fields via DriveRadar preview and reviewed before submit.`,
      resumeSummarySnapshot: `Tailored for ${job.role} using verified skills: ${match.matched.join(', ') || profile.skills.slice(0, 4).join(', ')}.`,
    });
    onClose();
  };

  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopyField = async (val: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((c) => (c === idx ? null : c)), 1400);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[var(--fg-subtle)]">
              Autofill Preview · {job.source}
            </div>
            <h3 className="text-sm font-semibold mt-0.5">
              {job.company} — {job.role}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-[var(--brand-soft)]/50 border border-[var(--brand)]/20 text-xs space-y-1.5">
          <div className="font-semibold text-[var(--brand-soft-fg)]">
            How real autofill works on external job portals
          </div>
          <p className="text-[var(--fg-muted)] leading-relaxed">
            Browsers block web pages from filling forms on other websites. For real 1-click autofill, load the included{' '}
            <strong className="text-[var(--fg)]">DriveRadar MV3 Chrome Extension</strong> (folder <code className="font-mono">extension/</code> or run{' '}
            <code className="font-mono">pnpm extension:pack</code>), paste your Profile JSON from Master Profile Vault, and click Fill on:
          </p>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {['Greenhouse', 'Lever', 'Ashby', 'Workday', 'Google Forms'].map((portal) => (
              <span
                key={portal}
                className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[11px] font-medium text-[var(--fg)]"
              >
                {portal}
              </span>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5">
            {filledCount === fields.length ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-[var(--brand)]" />
            )}
            {filledCount === fields.length
              ? `Previewed all ${fields.length} fields from Master Profile.`
              : filling
                ? `Previewing field ${filledCount}/${fields.length}...`
                : `Preview ${fields.length} fields mapped from your Master Profile.`}
          </span>
          <button
            onClick={startAutofill}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--brand)] text-[var(--brand-fg)] font-semibold"
          >
            <Zap className="w-3.5 h-3.5" />
            Preview Autofill
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {fields.map(([label, val], idx) => {
            const done = idx < filledCount;
            return (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[var(--fg-subtle)]">{label}</span>
                  {val && (
                    <button
                      type="button"
                      onClick={() => handleCopyField(val, idx)}
                      className="text-[11px] font-medium text-[var(--brand)] hover:underline"
                    >
                      {copiedIdx === idx ? 'Copied!' : 'Copy'}
                    </button>
                  )}
                </div>
                <input
                  readOnly
                  value={done ? val : ''}
                  placeholder={val || '(empty)'}
                  className={`w-full px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border font-mono transition ${
                    done ? 'border-[var(--success)] text-[var(--fg)]' : 'border-[var(--border)]'
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--fg-subtle)]">Human-in-the-loop: Review every field before you submit.</span>
          <div className="flex items-center gap-2">
            {job.applyUrl && isSafeHttpUrl(job.applyUrl) && (
              <a
                href={job.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] text-xs font-medium"
              >
                Open Portal
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              disabled={filledCount < fields.length}
              onClick={handleConfirm}
              className="px-4 py-1.5 rounded-lg bg-[var(--success)] text-white text-xs font-semibold disabled:opacity-50"
            >
              Log in Tracker
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Immutable Snapshot Viewer ---------- */
export function SnapshotModal({
  entry,
  profile,
  onUpdateNotes,
  onClose,
}: {
  entry: TrackerEntry;
  profile: MasterProfile;
  onUpdateNotes: (id: string, notes: string) => void;
  onClose: () => void;
}) {
  const [notesDraft, setNotesDraft] = useState(entry.notes ?? '');
  const sentProjects = profile.projects.filter((p) => entry.selectedProjectIds.includes(p.id));
  const timeline = entry.timeline ?? [{ status: entry.status, date: entry.date, note: 'Recorded in Tracker' }];
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-3.5 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[var(--fg-subtle)]">Immutable Application Snapshot · {entry.date}</div>
            <h3 className="text-base font-bold mt-0.5">
              {entry.company} — {entry.role}
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="px-2.5 py-1 rounded bg-[var(--surface-muted)] font-medium">Channel: {entry.channel}</span>
          <span className="px-2.5 py-1 rounded bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-mono font-semibold">
            ATS Match: {entry.matchScore}%
          </span>
          <span className="px-2.5 py-1 rounded border border-[var(--border)] font-medium uppercase">
            {entry.status}
          </span>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div className="font-semibold mb-1.5">Application Timeline</div>
          <div className="space-y-1">
            {timeline.map((ev, i) => (
              <div key={`${ev.date}-${i}`} className="flex items-center justify-between gap-2 text-[var(--fg-muted)]">
                <span className="font-medium text-[var(--fg)] uppercase">{ev.status}</span>
                <span className="font-mono">{ev.date}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] space-y-2">
          <div className="font-semibold">Personal Notes & Follow-Up</div>
          <textarea
            rows={2}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="OA link, HR contact, interview feedback, follow-up date..."
            className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs"
          />
          <button
            onClick={() => onUpdateNotes(entry.id, notesDraft)}
            className="px-3 py-1 rounded bg-[var(--brand)] text-[var(--brand-fg)] font-semibold"
          >
            Save Notes
          </button>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div className="font-semibold mb-1">Exact Tailored Summary Sent</div>
          <p className="text-[var(--fg-muted)]">{entry.resumeSummarySnapshot || 'Saved before tailoring.'}</p>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div className="font-semibold mb-1">Exact Projects Included</div>
          <ul className="list-disc pl-4 space-y-0.5 text-[var(--fg-muted)]">
            {sentProjects.map((p) => (
              <li key={p.id}>
                <strong className="text-[var(--fg)]">{p.name}</strong> ({p.stack.join(', ')})
              </li>
            ))}
          </ul>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div className="font-semibold mb-1">Email / Submission Note Snapshot</div>
          <p className="text-[var(--fg-muted)] leading-relaxed">{entry.emailSnapshot || 'Bookmark saved — tailor and apply when ready.'}</p>
        </div>

        <div className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div className="font-semibold mb-1">Likely Interview Questions (Based on What You Sent)</div>
          <ul className="list-disc pl-4 space-y-1">
            <li>Walk through architecture & tradeoffs inside <strong>{sentProjects[0]?.name ?? 'your primary project'}</strong>.</li>
            <li>How did you measure performance or reliability gains?</li>
            <li>Expect fundamentals directly tied to the saved JD snapshot.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

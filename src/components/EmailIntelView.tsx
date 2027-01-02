'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { EmailCategory, EmailIntelResult } from '@/lib/email-intel';
import type { TrackerEntry } from '@/lib/types';
import { GmailAutoSyncCard } from './GmailAutoSyncCard';

const CATEGORY_META: Record<EmailCategory, { label: string; badgeClass: string }> = {
  oa_invite: {
    label: 'OA / Coding Test',
    badgeClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
  },
  interview_invite: {
    label: 'Interview Invite',
    badgeClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  },
  offer: {
    label: 'Offer Letter',
    badgeClass: 'bg-emerald-500/15 text-[var(--success)] border-emerald-500/35',
  },
  rejection: {
    label: 'Application Update / Closed',
    badgeClass: 'bg-red-500/10 text-[var(--danger)] border-red-500/25',
  },
  drive_announcement: {
    label: 'Hiring / Walk-In Drive',
    badgeClass: 'bg-amber-500/12 text-[var(--warning)] border-amber-500/25',
  },
  general: {
    label: 'General Email',
    badgeClass: 'bg-[var(--surface-muted)] text-[var(--fg-muted)] border-[var(--border)]',
  },
};

export function EmailIntelView({
  onSaveToTracker,
  onToast,
}: {
  onSaveToTracker: (entry: TrackerEntry) => void;
  onToast: (msg: string) => void;
}) {
  const [from, setFrom] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<EmailIntelResult | null>(null);
  const [draftReply, setDraftReply] = useState('');

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 10) {
      setError('Paste at least 10 characters of the hiring email body.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/email-intel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: from.trim(), subject: subject.trim(), body: body.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: EmailIntelResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.result) {
        setError(data?.error ?? `Could not analyze email (HTTP ${res.status}).`);
        return;
      }
      setResult(data.result);
      setDraftReply(data.result.draftReply ?? '');
      onToast(
        data.result.riskLevel === 'danger'
          ? 'Warning: Likely Scam / Fee Trap detected!'
          : `Detected: ${CATEGORY_META[data.result.category].label}`
      );
    } catch {
      setError('Network error while calling /api/email-intel.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyDraft = async () => {
    if (!draftReply.trim()) return;
    try {
      await navigator.clipboard.writeText(draftReply);
      onToast('Reply draft copied — review before sending!');
    } catch {
      onToast('Could not copy automatically — select and copy the draft text.');
    }
  };

  const handleTrackEmail = () => {
    if (!result) return;
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const entry: TrackerEntry = {
      id: `t_email_${Date.now()}`,
      jobId: `email_${Date.now()}`,
      company: result.company ?? 'Unknown Company',
      role: result.role ?? (subject.trim() || 'Hiring Update'),
      status: result.suggestedTrackerStatus,
      date: today,
      matchScore: 0,
      selectedProjectIds: [],
      channel: 'Email Intelligence',
      jdSnapshot: body.trim().slice(0, 1500),
      emailSnapshot: draftReply.trim() || result.summary,
      resumeSummarySnapshot: '',
      notes: result.deadline ? `Deadline: ${result.deadline}` : undefined,
      timeline: [{ status: result.suggestedTrackerStatus, date: today, note: result.summary }],
    };
    onSaveToTracker(entry);
  };

  return (
    <div className="space-y-5">
      <div className="card-elevated rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold tracking-tight">Hiring Email Analyzer</h2>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
              Paste any OA invite, interview mail, offer, or rejection to extract deadlines, safe links, Tracker status &amp; an approval-required reply draft.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="https://mail.google.com/mail/u/0/#search/(%22online%20assessment%22%20OR%20%22coding%20test%22%20OR%20%22interview%22%20OR%20%22hackerrank%22%20OR%20%22codility%22)"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[11px] font-semibold transition"
          >
            Find OA Mails in Gmail
            <ExternalLink className="w-3 h-3" />
          </a>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-[var(--success)] text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Never Auto-Sends
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Input Form */}
        <form onSubmit={handleAnalyze} className="lg:col-span-6 card-elevated rounded-2xl p-4 sm:p-5 space-y-3 text-xs flex flex-col">
          <div className="grid grid-cols-1 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[var(--fg-muted)] font-medium">From (optional)</span>
              <input
                type="text"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                placeholder="talent@company.com"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[var(--fg-muted)] font-medium">Subject (optional)</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Online Assessment Link — SDE Intern"
                className="w-full px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--brand)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <span className="text-[var(--fg-muted)] font-medium">Email Body</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFrom('university-recruiting@razorpay.com');
                  setSubject('Online Assessment — SDE Intern (2026 Batch)');
                  setBody(
                    'Hi,\n\nThank you for applying for the SDE Intern role at Razorpay.\nPlease complete your online coding assessment by 10 Jan 2027, 11:59 PM IST.\n\nTest link: https://www.hackerrank.com/test/example\n\nBest,\nRazorpay Talent Team'
                  );
                  setError('');
                }}
                className="px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[11px] font-medium transition"
              >
                Sample OA
              </button>
              <button
                type="button"
                onClick={() => {
                  setFrom('recruiting@supabase.com');
                  setSubject('Technical Interview Invitation — Full Stack Engineer');
                  setBody(
                    'Hi,\n\nWe would love to invite you to a 45-minute technical interview for the Full Stack Engineer role at Supabase.\nPlease book your slot before 08 Jan 2027.\n\nCalendar: https://cal.com/supabase-interview\n\nCheers,\nSupabase Recruiting'
                  );
                  setError('');
                }}
                className="px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[11px] font-medium transition"
              >
                Sample Interview
              </button>
              <button
                type="button"
                onClick={() => {
                  setFrom('hr.jobs2027@gmail.com');
                  setSubject('Urgent Selection — Software Trainee');
                  setBody(
                    'Congratulations! You are selected directly without interview.\nPlease pay Rs 1500 refundable registration fee via UPI within 2 hours to confirm your laptop dispatch and training slot.\nAlso a 2-year bond applies with original certificates submission.\n\nMessage on WhatsApp only.'
                  );
                  setError('');
                }}
                className="px-2 py-0.5 rounded-full border border-[var(--danger)]/40 bg-[var(--danger)]/5 hover:border-[var(--danger)] text-[var(--danger)] text-[11px] font-medium transition"
              >
                Sample Scam
              </button>
            </div>
          </div>

          <label className="block space-y-1 flex-1 flex flex-col">
            <span className="sr-only">Email Body</span>
            <textarea
              rows={9}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Paste the full hiring email text here..."
              className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-[11.5px] leading-relaxed focus:outline-none focus:border-[var(--brand)]"
            />
          </label>

          {error && (
            <div className="px-3 py-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold shadow-sm transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {loading ? 'Analyzing Email...' : 'Analyze Hiring Email'}
          </button>
        </form>

        {/* Extracted Intelligence */}
        <div className="lg:col-span-6 flex flex-col">
          {!result ? (
            <div className="card-elevated rounded-2xl p-8 h-full min-h-[300px] flex flex-col items-center justify-center text-center text-xs text-[var(--fg-subtle)] space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center">
                <Mail className="w-6 h-6 text-[var(--fg-subtle)]" />
              </div>
              <div className="font-semibold text-sm text-[var(--fg-muted)]">No email analyzed yet</div>
              <p className="max-w-xs leading-relaxed">
                Paste any hiring email on the left to extract category, deadline, safe links, and an editable reply draft.
              </p>
            </div>
          ) : (
            <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold ${
                      result.riskLevel === 'danger'
                        ? 'bg-red-500/12 text-[var(--danger)] border-red-500/30'
                        : CATEGORY_META[result.category].badgeClass
                    }`}
                  >
                    {result.riskLevel === 'danger' ? (
                      <ShieldAlert className="w-3.5 h-3.5" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    {result.riskLevel === 'danger'
                      ? 'Scam / Fee Trap'
                      : CATEGORY_META[result.category].label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                      result.mode === 'gemini'
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] border-[var(--brand)]/25'
                        : 'bg-[var(--surface-muted)] text-[var(--fg-subtle)] border-[var(--border)]'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    {result.mode === 'gemini' ? 'Gemini AI' : 'Smart Rules'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {result.deadline && result.riskLevel !== 'danger' && (
                    <button
                      type="button"
                      onClick={() => {
                        const summary = `${result.company ?? 'Hiring'} — ${result.role ?? CATEGORY_META[result.category].label}`;
                        const parsed = Date.parse(result.deadline ?? '');
                        const dt = Number.isNaN(parsed) ? new Date(Date.now() + 24 * 60 * 60 * 1000) : new Date(parsed);
                        const pad = (n: number) => String(n).padStart(2, '0');
                        const stamp = `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T090000Z`;
                        const endStamp = `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T100000Z`;
                        const ics = [
                          'BEGIN:VCALENDAR',
                          'VERSION:2.0',
                          'PRODID:-//DriveRadar//Email Intel//EN',
                          'BEGIN:VEVENT',
                          `UID:driveradar-${Date.now()}@driveradar.in`,
                          `DTSTAMP:${stamp}`,
                          `DTSTART:${stamp}`,
                          `DTEND:${endStamp}`,
                          `SUMMARY:${summary}`,
                          `DESCRIPTION:${(result.summary ?? '').replace(/\n/g, ' ')}`,
                          'END:VEVENT',
                          'END:VCALENDAR',
                        ].join('\r\n');
                        const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${(result.company ?? 'deadline').replace(/\s+/g, '_')}_reminder.ics`;
                        a.click();
                        URL.revokeObjectURL(url);
                        onToast('Downloaded .ics calendar reminder — open to add to Google/Apple Calendar!');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] font-semibold transition"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      Add to Calendar (.ics)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleTrackEmail}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-semibold transition ${
                      result.riskLevel === 'danger'
                        ? 'border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)] hover:bg-[var(--danger)]/15'
                        : 'bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)]'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {result.riskLevel === 'danger'
                      ? 'Save Warning to Tracker'
                      : `Save to Tracker (${result.suggestedTrackerStatus.toUpperCase()})`}
                  </button>
                </div>
              </div>

              {/* Scam / Bond Trap Safety Banner */}
              <div
                className={`p-3 rounded-xl border space-y-1.5 ${
                  result.riskLevel === 'danger'
                    ? 'bg-red-500/10 border-red-500/35 text-[var(--danger)]'
                    : result.riskLevel === 'caution'
                      ? 'bg-amber-500/10 border-amber-500/35 text-[var(--warning)]'
                      : 'bg-emerald-500/8 border-emerald-500/25 text-[var(--success)]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {result.riskLevel === 'danger' ? (
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                  ) : result.riskLevel === 'caution' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {result.riskLevel === 'danger'
                      ? 'High Risk — Likely Scam / Fee Trap'
                      : result.riskLevel === 'caution'
                        ? 'Caution — Review Terms Carefully'
                        : 'Looks Safe — No Scam or Bond Trap Detected'}
                  </span>
                </div>
                {result.redFlags.length > 0 && (
                  <ul className="list-disc pl-5 space-y-0.5 text-[11.5px] text-[var(--fg-muted)]">
                    {result.redFlags.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                )}
              </div>

              <p className="text-[var(--fg-muted)] leading-relaxed">{result.summary}</p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                  <div className="text-[var(--fg-subtle)]">Company</div>
                  <div className="font-semibold mt-0.5 truncate">{result.company ?? '—'}</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                  <div className="text-[var(--fg-subtle)]">Role</div>
                  <div className="font-semibold mt-0.5 truncate">{result.role ?? '—'}</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--surface-muted)]/60 border border-[var(--border)]">
                  <div className="text-[var(--fg-subtle)] inline-flex items-center gap-1">
                    <CalendarClock className="w-3 h-3" />
                    Deadline
                  </div>
                  <div className="font-semibold mt-0.5 truncate text-[var(--warning)]">
                    {result.deadline ?? 'Not specified'}
                  </div>
                </div>
              </div>

              {result.actionLinks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-[var(--fg-muted)]">Safe Action Links</div>
                  <div className="space-y-1">
                    {result.actionLinks.map((url) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)] text-[var(--brand)] transition"
                      >
                        <span className="truncate">{url}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {draftReply && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--fg-muted)]">Reply Draft (Review before sending)</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyDraft()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] font-semibold transition"
                      >
                        <Copy className="w-3 h-3" />
                        Copy Draft
                      </button>
                      <a
                        href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(from.trim())}&su=${encodeURIComponent(subject.trim() ? `Re: ${subject.trim()}` : `Re: ${result.company ?? 'Application'}`)}&body=${encodeURIComponent(draftReply)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold transition"
                      >
                        <Mail className="w-3 h-3" />
                        Reply in Gmail
                      </a>
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] leading-relaxed focus:outline-none focus:border-[var(--brand)]"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <GmailAutoSyncCard onToast={onToast} />
    </div>
  );
}

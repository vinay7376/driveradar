'use client';

import { useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { generateGmailAppsScript } from '@/lib/gmail-apps-script';

export function GmailAutoSyncCard({ onToast }: { onToast: (msg: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [intervalMinutes, setIntervalMinutes] = useState<10 | 15 | 30>(15);
  const [lookbackDays, setLookbackDays] = useState(2);

  const scriptCode = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? window.location.origin
        : 'https://driveradar-nine.vercel.app';
    return generateGmailAppsScript({
      apiBaseUrl: origin,
      intervalMinutes,
      lookbackDays,
    });
  }, [intervalMinutes, lookbackDays]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      onToast('Apps Script copied! Paste it into script.google.com and run setupDriveRadarTrigger.');
    } catch {
      setExpanded(true);
      onToast('Could not auto-copy — expand and copy the script manually.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([scriptCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'driveradar-gmail-autosync.gs';
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded driveradar-gmail-autosync.gs');
  };

  return (
    <div className="card-elevated rounded-2xl p-4 sm:p-5 space-y-4 border border-[var(--brand)]/25">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-[var(--success)] flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold tracking-tight">
                Auto-Sync Gmail &amp; Calendar Reminders
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/12 text-[var(--success)] text-[10px] font-semibold">
                <ShieldCheck className="w-3 h-3" />
                Zero-OAuth · 100% Free
              </span>
            </div>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5 max-w-2xl">
              Runs inside your own Google Account via Apps Script — automatically scans OA, interview &amp; offer mails, runs Gemini scam detection, labels warnings, and creates Google Calendar reminders (2 hr + 30 min before).
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] text-xs font-medium transition"
        >
          {expanded ? 'Hide Script' : 'Preview Script'}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-2 text-[var(--fg-muted)]">
            <span className="font-medium">Scan every</span>
            <select
              value={intervalMinutes}
              onChange={(e) => setIntervalMinutes(Number(e.target.value) as 10 | 15 | 30)}
              className="dr-select px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs font-medium focus:outline-none focus:border-[var(--brand)]"
            >
              <option value={10}>10 mins</option>
              <option value={15}>15 mins</option>
              <option value={30}>30 mins</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-[var(--fg-muted)]">
            <span className="font-medium">Lookback</span>
            <select
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
              className="dr-select px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs font-medium focus:outline-none focus:border-[var(--brand)]"
            >
              <option value={1}>Last 1 day</option>
              <option value={2}>Last 2 days</option>
              <option value={7}>Last 7 days</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition shadow-sm"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Auto-Sync Script
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] text-xs font-semibold transition"
          >
            <Download className="w-3.5 h-3.5" />
            Download .gs
          </button>
          <a
            href="https://script.google.com/home/start"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-xs font-semibold transition"
          >
            Open Apps Script
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* 3-Step Quick Guide */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 p-2.5">
          <span className="font-bold text-[var(--brand)]">Step 1 · Copy</span>
          <p className="text-[var(--fg-subtle)] mt-0.5">
            Click <strong>Copy Auto-Sync Script</strong> above and open <strong>script.google.com</strong> → New project.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 p-2.5">
          <span className="font-bold text-[var(--brand)]">Step 2 · Run Once</span>
          <p className="text-[var(--fg-subtle)] mt-0.5">
            Paste, save, select <code>setupDriveRadarTrigger</code> in the dropdown and click <strong>Run</strong>.
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)]/70 p-2.5">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--success)]">
            <Sparkles className="w-3 h-3" />
            Step 3 · Auto-Pilot
          </span>
          <p className="text-[var(--fg-subtle)] mt-0.5">
            Every {intervalMinutes} min it detects OA/interviews, flags scams (`DriveRadar-ScamWarning`), and books Calendar alerts.
          </p>
        </div>
      </div>

      {expanded && (
        <pre className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 overflow-x-auto text-[11px] leading-relaxed font-mono text-[var(--fg-muted)] max-h-80">
          {scriptCode}
        </pre>
      )}
    </div>
  );
}

'use client';

import { useMemo, useState } from 'react';
import { Bell, Check, Copy, ExternalLink, Mail, MessageCircle, Send, X } from 'lucide-react';
import { buildAlertsDigest } from '@/lib/alerts-digest';
import { KNOWN_CITIES } from '@/lib/parser';
import type { JobOpportunity, WorkMode } from '@/lib/types';

interface AlertsModalProps {
  open: boolean;
  onClose: () => void;
  jobs: JobOpportunity[];
  onToast: (msg: string) => void;
}

type ChannelTab = 'whatsapp' | 'telegram' | 'email';

export function AlertsModal({ open, onClose, jobs, onToast }: AlertsModalProps) {
  if (!open) return null;
  return <AlertsModalContent onClose={onClose} jobs={jobs} onToast={onToast} />;
}

function AlertsModalContent({ onClose, jobs, onToast }: Omit<AlertsModalProps, 'open'>) {
  const [city, setCity] = useState('all');
  const [workMode, setWorkMode] = useState<WorkMode | 'all'>('all');
  const [batch, setBatch] = useState('all');
  const [maxAgeHours, setMaxAgeHours] = useState<number>(168); // 7 days
  const [channel, setChannel] = useState<ChannelTab>('whatsapp');
  const [copied, setCopied] = useState(false);

  const digest = useMemo(
    () =>
      buildAlertsDigest(jobs, {
        city,
        workMode,
        batch,
        maxAgeHours: maxAgeHours > 0 ? maxAgeHours : undefined,
        limit: 12,
      }),
    [jobs, city, workMode, batch, maxAgeHours]
  );

  const activeText =
    channel === 'whatsapp'
      ? digest.whatsappText
      : channel === 'telegram'
        ? digest.telegramText
        : `Subject: ${digest.emailSubject}\n\n${digest.emailBody}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeText).then(() => {
      setCopied(true);
      onToast(`${channel === 'whatsapp' ? 'WhatsApp' : channel === 'telegram' ? 'Telegram' : 'Email'} digest copied!`);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(digest.whatsappText)}`;
  const telegramShareUrl = `https://t.me/share/url?url=${encodeURIComponent('https://driveradar-nine.vercel.app')}&text=${encodeURIComponent(digest.telegramText)}`;
  const apiUrl = `/api/alerts/digest?format=${channel}&city=${encodeURIComponent(city)}&mode=${encodeURIComponent(workMode)}&batch=${encodeURIComponent(batch)}&hours=${maxAgeHours}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Live Job Alerts & Channel Digest"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">Live Alerts & Channel Digest</h2>
              <p className="text-xs text-[var(--fg-subtle)]">
                Generate instant WhatsApp, Telegram, or Email digests from verified live roles.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--fg-subtle)] transition"
            aria-label="Close alerts modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Filters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            >
              <option value="all">All Cities</option>
              {KNOWN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as WorkMode | 'all')}
              className="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            >
              <option value="all">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-Site">On-Site</option>
            </select>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            >
              <option value="all">All Batches</option>
              <option value="2026">2026 Batch</option>
              <option value="2027">2027 Batch</option>
              <option value="2025">2025 Batch</option>
            </select>
            <select
              value={maxAgeHours}
              onChange={(e) => setMaxAgeHours(Number(e.target.value))}
              className="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)]"
            >
              <option value={24}>Last 24h</option>
              <option value={72}>Last 3 days</option>
              <option value={168}>Last 7 days</option>
              <option value={0}>All Live</option>
            </select>
          </div>

          {/* Channel Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle },
                  { key: 'telegram', label: 'Telegram', Icon: Send },
                  { key: 'email', label: 'Email Digest', Icon: Mail },
                ] as const
              ).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  onClick={() => setChannel(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition ${
                    channel === key
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                      : 'bg-[var(--bg)] text-[var(--fg-muted)] border-[var(--border)] hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <span className="text-xs font-mono text-[var(--fg-subtle)] tabular-nums">
              {digest.count} {digest.count === 1 ? 'role' : 'roles'} included
            </span>
          </div>

          {/* Preview */}
          <textarea
            readOnly
            rows={12}
            value={activeText}
            className="w-full p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-mono leading-relaxed focus:outline-none"
          />

          {/* API feed note */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fg-subtle)] px-1">
            <span>Bot / Cron API Feed:</span>
            <a
              href={apiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[var(--brand)] hover:underline truncate inline-flex items-center gap-1"
            >
              {apiUrl}
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>

        {/* Footer actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border)] flex flex-wrap items-center justify-end gap-2 bg-[var(--surface-muted)]/30">
          {channel === 'whatsapp' && (
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-[var(--success)] hover:bg-emerald-500/20 text-xs font-semibold transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Share on WhatsApp
            </a>
          )}
          {channel === 'telegram' && (
            <a
              href={telegramShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-sky-500/40 bg-sky-500/10 text-[var(--chart-2)] hover:bg-sky-500/20 text-xs font-semibold transition"
            >
              <Send className="w-3.5 h-3.5" />
              Share on Telegram
            </a>
          )}
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Digest'}
          </button>
        </div>
      </div>
    </div>
  );
}

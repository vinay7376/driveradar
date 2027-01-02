'use client';

import { Briefcase, CheckCircle2, FileText, Send, Trash2, TrendingUp } from 'lucide-react';
import type { TrackerEntry, TrackerStatus } from '@/lib/types';

interface TrackerViewProps {
  tracker: TrackerEntry[];
  onMoveStatus: (id: string, status: TrackerStatus) => void;
  onDelete: (id: string) => void;
  onOpenSnapshot: (entry: TrackerEntry) => void;
}

const COLUMNS: Array<{
  key: TrackerStatus;
  label: string;
  dotColor: string;
  group?: TrackerStatus[];
}> = [
  { key: 'saved', label: 'Saved', dotColor: 'bg-slate-400' },
  { key: 'applied', label: 'Applied', dotColor: 'bg-[var(--brand)]' },
  { key: 'oa', label: 'OA / Test', dotColor: 'bg-amber-500' },
  { key: 'interview', label: 'Interview', dotColor: 'bg-sky-500' },
  { key: 'offer', label: 'Offer', dotColor: 'bg-emerald-500' },
  { key: 'rejected', label: 'Closed', dotColor: 'bg-rose-500', group: ['rejected', 'ghosted'] },
];

const STATUS_OPTIONS: Array<{ value: TrackerStatus; label: string }> = [
  { value: 'saved', label: 'Saved' },
  { value: 'applied', label: 'Applied' },
  { value: 'oa', label: 'OA / Test' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'ghosted', label: 'Ghosted' },
];

export function TrackerView({ tracker, onMoveStatus, onDelete, onOpenSnapshot }: TrackerViewProps) {
  const total = tracker.length;
  const applied = tracker.filter((t) => t.status !== 'saved').length;
  const activeResponses = tracker.filter((t) => ['oa', 'interview', 'offer'].includes(t.status)).length;
  const callbackRate = applied > 0 ? Math.round((activeResponses / applied) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Total Tracked</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5">{total}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Applied</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">{applied}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-[var(--chart-2)] flex items-center justify-center shrink-0">
            <Send className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">OA / Interview / Offer</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">{activeResponses}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-[var(--success)] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Callback Rate</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--warning)]">{callbackRate}%</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[var(--warning)] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-6 gap-2.5 min-w-[940px] xl:min-w-0">
          {COLUMNS.map((col) => {
            const matchStatuses = col.group ?? [col.key];
            const items = tracker.filter((t) => matchStatuses.includes(t.status));
            return (
              <div
                key={col.key}
                className="card-elevated rounded-2xl p-2.5 space-y-2 min-h-[320px] flex flex-col"
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-semibold pb-2 border-b border-[var(--border)]">
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotColor}`} />
                    <span className="truncate">{col.label}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg)] border border-[var(--border)] font-mono text-[10.5px] tabular-nums shrink-0">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-[11px] text-[var(--fg-subtle)] py-10 px-2 text-center">
                    No roles here
                  </div>
                ) : (
                  <div className="space-y-2">
                    {items.map((entry) => (
                      <div
                        key={entry.id}
                        className="p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)]/50 space-y-2 text-xs transition"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenSnapshot(entry)}
                          className="w-full text-left group"
                          title="Open snapshot & AI mock interview"
                        >
                          <div className="font-semibold leading-snug line-clamp-2 group-hover:text-[var(--brand)] transition">
                            {entry.role}
                          </div>
                          <div className="text-[11px] text-[var(--fg-subtle)] mt-0.5 truncate">
                            {entry.company} · {entry.date}
                          </div>
                        </button>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/10 font-mono text-[10.5px] text-[var(--success)] font-bold tabular-nums shrink-0">
                            {entry.matchScore}%
                          </span>
                          <span className="text-[10.5px] text-[var(--fg-subtle)] truncate">
                            {entry.status === 'ghosted' ? 'Ghosted' : entry.channel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[var(--border)]">
                          <select
                            value={entry.status}
                            onChange={(e) => onMoveStatus(entry.id, e.target.value as TrackerStatus)}
                            className="px-1.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[11px] max-w-[96px]"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => onOpenSnapshot(entry)}
                              className="inline-flex items-center gap-0.5 text-[var(--brand)] hover:underline font-medium"
                              title="View Snapshot & Timeline"
                            >
                              <FileText className="w-3 h-3" />
                              Log
                            </button>
                            <button
                              onClick={() => onDelete(entry.id)}
                              className="text-[var(--fg-subtle)] hover:text-[var(--danger)] transition"
                              aria-label={`Delete ${entry.company} tracker entry`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

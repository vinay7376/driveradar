'use client';

import { FileText, Trash2 } from 'lucide-react';
import type { TrackerEntry, TrackerStatus } from '@/lib/types';

interface TrackerViewProps {
  tracker: TrackerEntry[];
  onMoveStatus: (id: string, status: TrackerStatus) => void;
  onDelete: (id: string) => void;
  onOpenSnapshot: (entry: TrackerEntry) => void;
}

const COLUMNS: Array<{ key: TrackerStatus; label: string }> = [
  { key: 'saved', label: 'Saved / RSVP' },
  { key: 'applied', label: 'Applied' },
  { key: 'interview', label: 'OA / Interview' },
  { key: 'offer', label: 'Offer / Closed' },
];

export function TrackerView({ tracker, onMoveStatus, onDelete, onOpenSnapshot }: TrackerViewProps) {
  const total = tracker.length;
  const applied = tracker.filter((t) => t.status !== 'saved').length;
  const interviews = tracker.filter((t) => t.status === 'interview' || t.status === 'offer').length;
  const callbackRate = applied > 0 ? Math.round((interviews / applied) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3.5">
          <div className="text-xs text-[var(--fg-subtle)]">Total Tracked</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-0.5">{total}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3.5">
          <div className="text-xs text-[var(--fg-subtle)]">Applied</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-[var(--chart-2)]">{applied}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3.5">
          <div className="text-xs text-[var(--fg-subtle)]">OA / Interview</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">{interviews}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3.5">
          <div className="text-xs text-[var(--fg-subtle)]">Callback Rate</div>
          <div className="text-xl font-bold font-mono tabular-nums mt-0.5 text-[var(--warning)]">{callbackRate}%</div>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-4 gap-3 min-w-[840px]">
          {COLUMNS.map((col) => {
            const items = tracker.filter((t) => t.status === col.key);
            return (
              <div
                key={col.key}
                className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-3 space-y-2.5 min-h-[280px]"
              >
                <div className="flex items-center justify-between text-xs font-semibold pb-2 border-b border-[var(--border)]">
                  <span>{col.label}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] font-mono tabular-nums">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="text-xs text-[var(--fg-subtle)] text-center py-10">Empty</div>
                ) : (
                  items.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-lg bg-[var(--bg)] border border-[var(--border)] space-y-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold leading-snug">{entry.role}</div>
                        <div className="text-[var(--fg-subtle)] mt-0.5">
                          {entry.company} · {entry.date}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[var(--success)] font-semibold">{entry.matchScore}% match</span>
                        <span className="text-[var(--fg-subtle)] truncate max-w-[110px]">{entry.channel}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]">
                        <select
                          value={entry.status}
                          onChange={(e) => onMoveStatus(entry.id, e.target.value as TrackerStatus)}
                          className="px-1.5 py-1 rounded bg-[var(--surface)] border border-[var(--border)] text-xs"
                        >
                          {COLUMNS.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label.split(' ')[0]}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => onOpenSnapshot(entry)}
                            className="inline-flex items-center gap-1 text-[var(--brand)] hover:underline font-medium"
                          >
                            <FileText className="w-3 h-3" />
                            Snapshot
                          </button>
                          <button
                            onClick={() => onDelete(entry.id)}
                            className="text-[var(--fg-subtle)] hover:text-[var(--danger)] transition"
                            aria-label={`Delete ${entry.company} tracker entry`}
                            title="Remove from Tracker"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

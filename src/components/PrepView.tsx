'use client';

import { useMemo, useState } from 'react';
import { CheckSquare, Clock, Plus, Square, Target, Trash2 } from 'lucide-react';
import { computeSkillGaps } from '@/lib/matcher';
import type { JobOpportunity, MasterProfile, PrepItem, TrackerEntry } from '@/lib/types';

interface PrepViewProps {
  jobs: JobOpportunity[];
  profile: MasterProfile;
  tracker: TrackerEntry[];
  checklist: PrepItem[];
  onLearnSkill: (skill: string) => void;
  onAddChecklist: (text: string) => void;
  onToggleChecklist: (id: string) => void;
  onDeleteChecklist: (id: string) => void;
}

export function PrepView({
  jobs,
  profile,
  tracker,
  checklist,
  onLearnSkill,
  onAddChecklist,
  onToggleChecklist,
  onDeleteChecklist,
}: PrepViewProps) {
  const [newTask, setNewTask] = useState('');
  const gaps = useMemo(() => computeSkillGaps(jobs, profile), [jobs, profile]);
  const hoursSaved = Math.round(tracker.length * 1.5);
  const doneCount = checklist.filter((c) => c.done).length;
  const progressPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTask.trim();
    if (cleaned.length < 3) return;
    onAddChecklist(cleaned);
    setNewTask('');
  };

  return (
    <div className="space-y-5">
      <div className="card-3d rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold">Stop Blind-Applying. Start Targeting.</h2>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
              Every missing skill below is mined directly from live tech JDs against your Master Profile.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0 sm:text-right">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Est. Form-Filling Saved</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-[var(--success)]">{hoursSaved} hrs</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-[var(--success)] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 card-elevated rounded-2xl p-5 space-y-3.5">
          <div>
            <h3 className="text-sm font-bold">Top Missing Skills Across Live Tech Roles</h3>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
              After shipping a real project with a skill, mark it learned to unlock higher match scores.
            </p>
          </div>
          {gaps.length === 0 ? (
            <div className="p-5 rounded-xl bg-emerald-500/8 border border-emerald-500/25 text-xs text-[var(--success)] font-medium text-center">
              Zero major skill gaps remaining across all live tech roles!
            </div>
          ) : (
            <div className="space-y-2.5">
              {gaps.slice(0, 8).map((gap) => (
                <div
                  key={gap.skill}
                  className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)]/40 flex items-center justify-between gap-3 text-xs transition"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{gap.skill}</span>
                      <span className="font-mono tabular-nums text-[var(--fg-subtle)]">
                        {gap.percentage}% of live roles
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] mt-1.5 overflow-hidden">
                      <div
                        className="h-full bg-[var(--warning)] rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, gap.percentage * 1.6)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => onLearnSkill(gap.skill)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-soft-fg)] font-semibold shrink-0 transition"
                  >
                    + Learned
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 card-elevated rounded-2xl p-5 space-y-3.5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Focused Daily Prep Checklist</h3>
              {checklist.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-[11px] font-bold font-mono tabular-nums">
                  {doneCount}/{checklist.length} ({progressPct}%)
                </span>
              )}
            </div>
            {checklist.length > 0 && (
              <div className="w-full h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--success)] rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add a prep task (e.g. Solve 2 DP problems)..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold shrink-0 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          <div className="space-y-2">
            {checklist.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs text-[var(--fg-subtle)] leading-relaxed">
                No personal checklist items yet. Add your first daily prep goal above or work through the live missing skills on the left.
              </div>
            ) : (
              checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)] transition text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(item.id)}
                    className="flex-1 text-left flex items-start gap-2.5 min-w-0"
                  >
                    {item.done ? (
                      <CheckSquare className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--fg-subtle)] shrink-0 mt-0.5" />
                    )}
                    <span className={item.done ? 'line-through text-[var(--fg-subtle)]' : 'text-[var(--fg)]'}>
                      {item.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteChecklist(item.id)}
                    className="p-1 rounded-lg text-[var(--fg-subtle)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/10 shrink-0 transition"
                    aria-label={`Delete task ${item.text}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

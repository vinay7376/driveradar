'use client';

import { useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  Flame,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import type { PrepSprintResult } from '@/lib/ai-assistant';
import { computeSkillGaps, isLikelyBpoTrap } from '@/lib/matcher';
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

const SUGGESTED_TASKS = [
  'Solve 2 Medium DSA problems',
  'Update 1 project README with metrics',
  'Review SQL joins & indexing',
];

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
  const [sprint, setSprint] = useState<PrepSprintResult | null>(null);
  const [sprintLoading, setSprintLoading] = useState(false);
  const [sprintError, setSprintError] = useState('');
  const liveTechCount = useMemo(
    () => jobs.filter((j) => !isLikelyBpoTrap(j)).length,
    [jobs]
  );
  const gaps = useMemo(() => computeSkillGaps(jobs, profile), [jobs, profile]);
  const hoursSaved = Math.round(tracker.length * 1.5);
  const doneCount = checklist.filter((c) => c.done).length;
  const progressPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0;

  const highImpact = gaps.filter((g) => g.percentage >= 25).slice(0, 6);
  const strongBoost = gaps.filter((g) => g.percentage < 25 && g.percentage >= 12).slice(0, 6);
  const bonusSkills = gaps.filter((g) => g.percentage < 12).slice(0, 6);

  const handleGenerateSprint = async () => {
    setSprintLoading(true);
    setSprintError('');
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sprint',
          targetRole: 'Software Engineer',
          missingSkills: gaps.slice(0, 5).map((g) => g.skill),
          currentSkills: profile.skills.slice(0, 25),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: PrepSprintResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.result) {
        setSprintError(data?.error ?? `Could not generate sprint (HTTP ${res.status}).`);
        return;
      }
      setSprint(data.result);
    } catch {
      setSprintError('Network error while generating 7-day sprint.');
    } finally {
      setSprintLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTask.trim();
    if (cleaned.length < 3) return;
    onAddChecklist(cleaned);
    setNewTask('');
  };

  const renderTier = (
    title: string,
    subtitle: string,
    items: typeof gaps,
    badgeClass: string,
    barClass: string
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider ${badgeClass}`}>
              {title}
            </span>
            <span className="text-[11px] text-[var(--fg-subtle)]">{subtitle}</span>
          </div>
          <span className="text-[11px] font-mono text-[var(--fg-subtle)]">{items.length}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {items.map((gap) => {
            const roleEstimate = Math.max(1, Math.round((gap.percentage / 100) * liveTechCount));
            return (
              <div
                key={gap.skill}
                className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand)]/50 space-y-2 text-xs transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{gap.skill}</div>
                    <div className="text-[11px] font-mono tabular-nums text-[var(--fg-subtle)] mt-0.5">
                      {liveTechCount > 0 ? `~${roleEstimate} / ${liveTechCount} roles` : `${gap.percentage}% demand`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLearnSkill(gap.skill)}
                    className="px-2 py-1 rounded-lg border border-[var(--border)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-soft-fg)] text-[11px] font-semibold shrink-0 transition"
                  >
                    + Learned
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                      style={{ width: `${Math.min(100, Math.max(8, gap.percentage * 1.6))}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono font-bold tabular-nums text-[var(--fg-muted)] shrink-0">
                    {gap.percentage}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">High-Impact Gaps</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-rose-500">
              {highImpact.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Verified Skills</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--brand)]">
              {profile.skills.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Checklist Progress</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--success)]">
              {progressPct}%
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-[var(--success)] flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
        </div>
        <div className="card-3d rounded-2xl p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[var(--fg-subtle)]">Time Saved</div>
            <div className="text-2xl font-bold font-mono tabular-nums mt-0.5 text-[var(--warning)]">
              {hoursSaved}h
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-[var(--warning)] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Skill Gap Priority Matrix */}
        <div className="lg:col-span-7 card-elevated rounded-2xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold">Skill Gap Priority Matrix</h2>
            <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
              Ranked by frequency across {liveTechCount} live tech roles. Learn high-impact skills first to unlock more matches.
            </p>
          </div>

          {gaps.length === 0 ? (
            <div className="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-center space-y-1">
              <div className="text-sm font-bold text-[var(--success)]">Zero major skill gaps!</div>
              <p className="text-xs text-[var(--fg-muted)]">
                Your Master Profile already covers the top requested technologies across the live feed.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {renderTier(
                'High Impact',
                '25%+ of live roles',
                highImpact,
                'bg-rose-500/12 text-rose-500',
                'bg-rose-500'
              )}
              {renderTier(
                'Strong Boost',
                '12–24% of live roles',
                strongBoost,
                'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]',
                'bg-[var(--brand)]'
              )}
              {renderTier(
                'Good to Have',
                'Under 12%',
                bonusSkills,
                'bg-[var(--surface-muted)] text-[var(--fg-muted)]',
                'bg-slate-400'
              )}
            </div>
          )}
        </div>

        {/* Daily Prep Checklist */}
        <div className="lg:col-span-5 card-elevated rounded-2xl p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Daily Prep Plan</h3>
              {checklist.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] text-[11px] font-bold font-mono tabular-nums">
                  {doneCount}/{checklist.length} done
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
              placeholder="Add a focused goal..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
            />
            <button
              type="submit"
              disabled={newTask.trim().length < 3}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold shrink-0 disabled:opacity-50 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          {checklist.length === 0 ? (
            <div className="space-y-3">
              <div className="p-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)]/50 text-center text-xs text-[var(--fg-subtle)]">
                No tasks yet. Pick a quick goal below or add your own above.
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_TASKS.map((task) => (
                  <button
                    key={task}
                    type="button"
                    onClick={() => onAddChecklist(task)}
                    className="px-2.5 py-1 rounded-full border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[11px] font-medium transition"
                  >
                    + {task}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border text-xs transition ${
                    item.done
                      ? 'bg-[var(--surface-muted)]/40 border-[var(--border)] opacity-75'
                      : 'bg-[var(--bg)] border-[var(--border)] hover:border-[var(--brand)]/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleChecklist(item.id)}
                    className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                  >
                    {item.done ? (
                      <CheckSquare className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--fg-subtle)] shrink-0 mt-0.5" />
                    )}
                    <span className={item.done ? 'line-through text-[var(--fg-subtle)]' : 'font-medium'}>
                      {item.text}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteChecklist(item.id)}
                    className="p-1 text-[var(--fg-subtle)] hover:text-[var(--danger)] transition shrink-0"
                    aria-label={`Delete task ${item.text}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* AI 7-Day Sprint Planner */}
      <div className="card-elevated rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
              <CalendarRange className="w-4.5 h-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold">AI 7-Day Skill Sprint Planner</h3>
                {sprint && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--brand-soft)] text-[var(--brand-soft-fg)]">
                    {sprint.mode === 'gemini' ? 'Gemini AI' : 'Smart Plan'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--fg-subtle)] mt-0.5">
                Turns your top missing skills into a concrete 60–90 min/day sprint plan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sprint && (
              <button
                type="button"
                onClick={() => {
                  sprint.days.forEach((d) => {
                    onAddChecklist(`Day ${d.day}: ${d.title} (${d.focusSkill})`);
                  });
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add All 7 Days
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerateSprint}
              disabled={sprintLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] text-xs font-semibold transition disabled:opacity-60"
            >
              {sprintLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {sprint ? 'Regenerate Sprint' : 'Generate 7-Day Sprint'}
            </button>
          </div>
        </div>

        {sprintError && (
          <div className="px-3 py-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)] text-xs">
            {sprintError}
          </div>
        )}

        {sprint && (
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[var(--fg-muted)]">{sprint.headline}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {sprint.days.map((d) => (
                <div
                  key={d.day}
                  className={`p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex flex-col justify-between gap-2 text-xs ${
                    d.day === 7 ? 'sm:col-span-2 lg:col-span-3' : ''
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-mono font-bold text-[10.5px]">
                        Day {d.day}
                      </span>
                      <span className="text-[10.5px] font-medium text-[var(--fg-subtle)] truncate">
                        {d.focusSkill}
                      </span>
                    </div>
                    <div className="font-bold text-[var(--fg)] leading-snug">{d.title}</div>
                    <p className="text-[11px] text-[var(--fg-muted)] leading-relaxed">{d.task}</p>
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] space-y-2">
                    <div className="text-[10.5px] text-[var(--success)] font-medium">
                      Ship: {d.deliverable}
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddChecklist(`Day ${d.day}: ${d.title} (${d.focusSkill})`)}
                      className="w-full py-1 rounded-lg border border-[var(--border)] hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand-soft-fg)] text-[11px] font-semibold transition"
                    >
                      + Add to Checklist
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

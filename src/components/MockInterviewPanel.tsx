'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, Loader2, MessageSquareCode, Sparkles, Target } from 'lucide-react';
import type { MockEvaluateResult, MockQuestion, MockQuestionsResult } from '@/lib/mock-interview';
import type { MasterProfile, TrackerEntry } from '@/lib/types';

const TYPE_META: Record<MockQuestion['type'], { label: string; cls: string }> = {
  architecture: { label: 'Architecture', cls: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25' },
  debugging: { label: 'Debugging', cls: 'bg-amber-500/12 text-[var(--warning)] border-amber-500/25' },
  core_jd: { label: 'Core JD', cls: 'bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] border-[var(--brand)]/25' },
  scale: { label: 'Scale', cls: 'bg-purple-500/12 text-purple-600 dark:text-purple-400 border-purple-500/25' },
  behavioral: { label: 'Behavioral', cls: 'bg-emerald-500/12 text-[var(--success)] border-emerald-500/25' },
};

export function MockInterviewPanel({
  entry,
  sentProjects,
}: {
  entry: TrackerEntry;
  sentProjects: MasterProfile['projects'];
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [qMode, setQMode] = useState<'gemini' | 'deterministic' | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluations, setEvaluations] = useState<Record<string, MockEvaluateResult>>({});
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  const payloadProjects = sentProjects.slice(0, 5).map((p) => ({
    name: p.name,
    stack: p.stack.slice(0, 12),
    bullets: p.bullets.slice(0, 6),
  }));

  const handleGenerateQuestions = async () => {
    setLoadingQuestions(true);
    setError('');
    try {
      const res = await fetch('/api/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'questions',
          company: entry.company,
          role: entry.role,
          jdSnapshot: entry.jdSnapshot,
          resumeSummary: entry.resumeSummarySnapshot,
          projects: payloadProjects,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: MockQuestionsResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.result) {
        setError(data?.error ?? `Could not generate questions (HTTP ${res.status}).`);
        return;
      }
      setQuestions(data.result.questions);
      setQMode(data.result.mode);
      setSelectedId(data.result.questions[0]?.id ?? '');
      requestAnimationFrame(() => {
        panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch {
      setError('Network error while generating mock interview questions.');
    } finally {
      setLoadingQuestions(false);
    }
  };

  const activeQuestion = questions.find((q) => q.id === selectedId) ?? questions[0] ?? null;
  const activeAnswer = activeQuestion ? answers[activeQuestion.id] ?? '' : '';
  const activeEval = activeQuestion ? evaluations[activeQuestion.id] ?? null : null;

  const handleEvaluate = async () => {
    if (!activeQuestion) return;
    if (activeAnswer.trim().length < 10) {
      setError('Write at least 10 characters of your answer before evaluating.');
      return;
    }
    setEvaluating(true);
    setError('');
    try {
      const res = await fetch('/api/mock-interview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'evaluate',
          company: entry.company,
          role: entry.role,
          question: activeQuestion.question,
          whatTheyLookFor: activeQuestion.whatTheyLookFor,
          answer: activeAnswer.trim(),
          jdSnapshot: entry.jdSnapshot.slice(0, 3000),
          projects: payloadProjects,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: MockEvaluateResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.result) {
        setError(data?.error ?? `Could not evaluate answer (HTTP ${res.status}).`);
        return;
      }
      setEvaluations((prev) => ({ ...prev, [activeQuestion.id]: data.result! }));
    } catch {
      setError('Network error while evaluating your answer.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div ref={panelRef} className="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--brand)]/25 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] flex items-center justify-center shrink-0">
            <MessageSquareCode className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold flex items-center gap-1.5">
              <span>AI Mock Interviewer</span>
              {qMode && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-fg)] font-medium">
                  {qMode === 'gemini' ? 'Gemini AI' : 'Smart Prep'}
                </span>
              )}
            </div>
            <div className="text-[11px] text-[var(--fg-subtle)] truncate">
              Tailored to the exact JD &amp; projects you submitted to {entry.company}.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateQuestions}
          disabled={loadingQuestions}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold transition disabled:opacity-60"
        >
          {loadingQuestions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {questions.length > 0 ? 'Regenerate' : 'Start Mock Round'}
        </button>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]">
          {error}
        </div>
      )}

      {questions.length === 0 && !loadingQuestions && (
        <div className="text-[11.5px] text-[var(--fg-muted)] leading-relaxed">
          Generate 5 realistic interview questions (Architecture, Debugging, Core JD, Scale &amp; Behavioral) from this saved snapshot — then type your answer for instant scoring &amp; feedback.
        </div>
      )}

      {questions.length > 0 && activeQuestion && (
        <div className="space-y-3">
          {/* Question Selector Pills */}
          <div className="flex flex-wrap gap-1.5">
            {questions.map((q, idx) => {
              const active = q.id === activeQuestion.id;
              const scored = evaluations[q.id];
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(q.id);
                    setError('');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium transition ${
                    active
                      ? 'bg-[var(--brand)] text-[var(--brand-fg)] border-[var(--brand)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:border-[var(--brand)]'
                  }`}
                >
                  <span>Q{idx + 1}</span>
                  <span className="opacity-80">· {TYPE_META[q.type].label}</span>
                  {scored && <span className="font-mono font-bold ml-0.5">{scored.score}/10</span>}
                </button>
              );
            })}
          </div>

          {/* Active Question Card */}
          <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${TYPE_META[activeQuestion.type].cls}`}>
                {TYPE_META[activeQuestion.type].label}
              </span>
            </div>
            <p className="font-semibold text-[12.5px] leading-relaxed text-[var(--fg)]">
              {activeQuestion.question}
            </p>
            <div className="flex items-start gap-1.5 text-[11px] text-[var(--fg-subtle)]">
              <Target className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--brand)]" />
              <span><strong>Interviewer looks for:</strong> {activeQuestion.whatTheyLookFor}</span>
            </div>
          </div>

          {/* Answer Input */}
          <div className="space-y-2">
            <textarea
              rows={4}
              value={activeAnswer}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [activeQuestion.id]: e.target.value }))}
              placeholder="Type your answer as you would speak it in the interview (architecture, tradeoffs, debugging steps, real impact)..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs leading-relaxed focus:outline-none focus:border-[var(--brand)]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleEvaluate}
                disabled={evaluating}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--success)] hover:opacity-90 text-white font-semibold transition disabled:opacity-60"
              >
                {evaluating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                {evaluating ? 'Scoring...' : 'Evaluate My Answer'}
              </button>
            </div>
          </div>

          {/* Evaluation Feedback */}
          {activeEval && (
            <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-xs ${
                      activeEval.score >= 8
                        ? 'bg-emerald-500/15 text-[var(--success)]'
                        : activeEval.score >= 6
                          ? 'bg-amber-500/15 text-[var(--warning)]'
                          : 'bg-red-500/12 text-[var(--danger)]'
                    }`}
                  >
                    {activeEval.score}/10 · {activeEval.verdict}
                  </span>
                </div>
                <span className="text-[10.5px] text-[var(--fg-subtle)]">
                  Scored by {activeEval.mode === 'gemini' ? 'Gemini AI' : 'Smart Rubric'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--success)]">What Worked</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--fg-muted)]">
                    {activeEval.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1">
                  <div className="font-semibold text-[var(--warning)]">How to Improve</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--fg-muted)]">
                    {activeEval.improvements.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[var(--surface-muted)]/70 border border-[var(--border)] space-y-1">
                <div className="font-semibold text-[var(--fg)]">Stronger Answer Outline</div>
                <p className="text-[var(--fg-muted)] leading-relaxed">{activeEval.sampleUpgrade}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { Copy, Loader2, Sparkles } from 'lucide-react';
import type { PortalAnswerResult } from '@/lib/ai-assistant';
import type { JobOpportunity, MasterProfile } from '@/lib/types';

const PRESET_QUESTIONS = [
  'Why do you want to join our team?',
  'Describe a tough bug you fixed.',
  'What project are you most proud of?',
];

export function CustomPortalAnswerBox({
  job,
  profile,
  selectedProjects,
  onToast,
}: {
  job: JobOpportunity;
  profile: MasterProfile;
  selectedProjects: MasterProfile['projects'];
  onToast: (msg: string) => void;
}) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<PortalAnswerResult | null>(null);

  const handleDraft = async () => {
    const q = question.trim();
    if (q.length < 5) {
      setError('Enter a question from the application form (5+ characters).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'portal_answer',
          company: job.company,
          role: job.role,
          question: q,
          jdSummary: job.description.slice(0, 2000),
          candidateName: profile.name,
          verifiedSkills: profile.skills.slice(0, 30),
          projects: selectedProjects.slice(0, 5).map((p) => ({
            name: p.name,
            stack: p.stack.slice(0, 12),
            bullets: p.bullets.slice(0, 5),
          })),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        result?: PortalAnswerResult;
        error?: string;
      } | null;
      if (!res.ok || !data?.result) {
        setError(data?.error ?? `Could not draft answer (HTTP ${res.status}).`);
        return;
      }
      setResult(data.result);
    } catch {
      setError('Network error while drafting portal answer.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.answer) return;
    try {
      await navigator.clipboard.writeText(result.answer);
      onToast('Copied custom portal answer!');
    } catch {
      onToast('Copy failed — select and copy manually.');
    }
  };

  return (
    <div className="p-3.5 rounded-xl bg-[var(--brand-soft)]/35 border border-[var(--brand)]/25 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[var(--brand)]" />
          AI Custom Application Question Writer
        </div>
        {result && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--surface)] border border-[var(--border)] text-[var(--brand)]">
            {result.mode === 'gemini' ? 'Gemini AI' : 'Smart Draft'}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESET_QUESTIONS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => {
              setQuestion(preset);
              setError('');
            }}
            className="px-2 py-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)] hover:text-[var(--brand)] text-[10.5px] font-medium transition"
          >
            {preset}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Paste any question from Greenhouse / Lever / Workday..."
          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-xs focus:outline-none focus:border-[var(--brand)]"
        />
        <button
          type="button"
          onClick={handleDraft}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--brand)] hover:bg-[var(--brand-hover)] text-[var(--brand-fg)] font-semibold shrink-0 transition disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          Draft Answer
        </button>
      </div>

      {error && (
        <div className="px-2.5 py-1.5 rounded-lg bg-[var(--danger)]/10 border border-[var(--danger)]/30 text-[var(--danger)]">
          {error}
        </div>
      )}

      {result && (
        <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
          <p className="text-[var(--fg-muted)] leading-relaxed whitespace-pre-wrap">{result.answer}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border)]">
            <span className="text-[10.5px] text-[var(--fg-subtle)]">
              {result.usedProjects.length > 0
                ? `Grounded in: ${result.usedProjects.join(', ')}`
                : 'Grounded in your verified skills'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] hover:bg-[var(--surface-muted)] font-semibold transition"
            >
              <Copy className="w-3 h-3" />
              Copy Answer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

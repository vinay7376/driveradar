import { describe, expect, it } from 'vitest';
import {
  buildFallbackQuestions,
  evaluateAnswerDeterministic,
  generateMockQuestionsWithAI,
} from '@/lib/mock-interview';

describe('mock-interview snapshot-aware helper', () => {
  it('generates 5 structured questions anchored to submitted projects and JD', () => {
    const res = buildFallbackQuestions({
      action: 'questions',
      company: 'Razorpay',
      role: 'Backend Engineer',
      jdSnapshot: 'Looking for Node.js, PostgreSQL, and Redis caching experience.',
      resumeSummary: 'Final year CS student building APIs.',
      projects: [
        {
          name: 'PayLedger',
          stack: ['Node.js', 'PostgreSQL', 'Redis'],
          bullets: ['Built idempotent webhook processing'],
        },
      ],
    });

    expect(res.mode).toBe('deterministic');
    expect(res.questions).toHaveLength(5);
    expect(res.questions.map((q) => q.type)).toEqual([
      'architecture',
      'debugging',
      'core_jd',
      'scale',
      'behavioral',
    ]);
    expect(res.questions[0].question).toContain('PayLedger');
  });

  it('scores a detailed answer with tradeoffs and metrics higher than a vague one', () => {
    const vague = evaluateAnswerDeterministic({
      action: 'evaluate',
      company: 'Razorpay',
      role: 'Backend Engineer',
      question: 'How did you handle scale?',
      whatTheyLookFor: 'tradeoffs and metrics',
      answer: 'I just used a database and it worked fine for my project.',
      jdSnapshot: '',
      projects: [{ name: 'PayLedger', stack: ['PostgreSQL'], bullets: [] }],
    });

    const strong = evaluateAnswerDeterministic({
      action: 'evaluate',
      company: 'Razorpay',
      role: 'Backend Engineer',
      question: 'How did you handle scale?',
      whatTheyLookFor: 'tradeoffs and metrics',
      answer:
        'First, I spotted the bottleneck in PayLedger when queries hit 450 ms under load. Instead of scaling hardware immediately, I added a Redis cache and a composite PostgreSQL index because reads outnumbered writes 10x. As a result, p95 latency dropped by 70% to under 120 ms for 2000 users.',
      jdSnapshot: '',
      projects: [{ name: 'PayLedger', stack: ['PostgreSQL', 'Redis'], bullets: [] }],
    });

    expect(strong.score).toBeGreaterThan(vague.score);
    expect(strong.verdict).toBe('Strong');
    expect(vague.improvements.length).toBeGreaterThan(0);
  });

  it('falls back cleanly to deterministic questions when GEMINI_API_KEY is unset', async () => {
    const res = await generateMockQuestionsWithAI(
      {
        action: 'questions',
        company: 'Stripe',
        role: 'SDE Intern',
        jdSnapshot: '',
        resumeSummary: '',
        projects: [],
      },
      ''
    );

    expect(res.mode).toBe('deterministic');
    expect(res.questions).toHaveLength(5);
  });
});

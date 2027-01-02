import { describe, expect, it } from 'vitest';
import {
  computeClusterSimilarity,
  computeSemanticMatches,
  cosineSimilarity,
  cosineToPercent,
  l2Normalize,
} from '@/lib/semantic-match';

describe('semantic-match Gemini embeddings helper', () => {
  it('L2-normalizes vectors so magnitude is 1 and identical vectors score 1', () => {
    const vec = l2Normalize([3, 4]);
    expect(vec[0]).toBeCloseTo(0.6, 5);
    expect(vec[1]).toBeCloseTo(0.8, 5);
    expect(cosineSimilarity(vec, vec)).toBeCloseTo(1, 5);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 5);
  });

  it('maps cosine similarity range to bounded 0-100 percentages', () => {
    expect(cosineToPercent(0.3)).toBe(0);
    expect(cosineToPercent(0.66)).toBe(50);
    expect(cosineToPercent(0.92)).toBe(100);
  });

  it('matches related tech clusters semantically in fallback mode (React <-> Next.js, Postgres <-> SQL)', () => {
    const reactToNext = computeClusterSimilarity('Skills: React, TypeScript', 'Looking for Next.js frontend engineer');
    const unrelated = computeClusterSimilarity('Skills: React, TypeScript', 'Looking for Swift iOS engineer');
    expect(reactToNext).toBeGreaterThan(unrelated);
  });

  it('falls back cleanly to semantic-clusters when GEMINI_API_KEY is unset', async () => {
    const res = await computeSemanticMatches(
      {
        profileText: 'Skills: Python, FastAPI, PostgreSQL. Built REST APIs.',
        jobs: [
          { id: 'j1', text: 'Backend Engineer — Django, SQL, microservices' },
          { id: 'j2', text: 'iOS Developer — Swift, UIKit' },
        ],
      },
      ''
    );

    expect(res.mode).toBe('semantic-clusters');
    expect(res.scores.j1).toBeGreaterThan(res.scores.j2);
  });
});

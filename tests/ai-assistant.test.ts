import { describe, expect, it } from 'vitest';
import {
  buildFallbackPortalAnswer,
  buildFallbackSprint,
  generatePortalAnswerWithAI,
  generatePrepSprintWithAI,
} from '@/lib/ai-assistant';

describe('ai-assistant sprint & portal answers', () => {
  it('builds a 7-day sprint focused on top missing skills', () => {
    const res = buildFallbackSprint({
      action: 'sprint',
      targetRole: 'Backend Engineer',
      missingSkills: ['Docker', 'Redis', 'System Design'],
      currentSkills: ['Node.js', 'SQL'],
    });

    expect(res.mode).toBe('deterministic');
    expect(res.days).toHaveLength(7);
    expect(res.days[0].focusSkill).toBe('Docker');
    expect(res.days[2].focusSkill).toBe('Redis');
    expect(res.headline).toContain('Backend Engineer');
  });

  it('drafts truthful portal answers anchored to verified projects', () => {
    const res = buildFallbackPortalAnswer({
      action: 'portal_answer',
      company: 'Razorpay',
      role: 'SDE Intern',
      question: 'Why do you want to join Razorpay?',
      jdSummary: 'Payments infrastructure and APIs.',
      candidateName: 'Vinay',
      verifiedSkills: ['TypeScript', 'Next.js', 'PostgreSQL'],
      projects: [
        {
          name: 'DriveRadar',
          stack: ['Next.js', 'PostgreSQL'],
          bullets: ['Synced 62 live ATS boards into Postgres'],
        },
      ],
    });

    expect(res.mode).toBe('deterministic');
    expect(res.answer).toContain('Razorpay');
    expect(res.answer).toContain('DriveRadar');
    expect(res.usedProjects).toContain('DriveRadar');
  });

  it('falls back cleanly when GEMINI_API_KEY is unset', async () => {
    const sprint = await generatePrepSprintWithAI(
      { action: 'sprint', targetRole: 'Frontend Engineer', missingSkills: ['Testing'], currentSkills: ['React'] },
      ''
    );
    const qa = await generatePortalAnswerWithAI(
      {
        action: 'portal_answer',
        company: 'Linear',
        role: 'Software Engineer',
        question: 'Tell us about a tough bug you fixed.',
        jdSummary: '',
        candidateName: '',
        verifiedSkills: ['TypeScript'],
        projects: [],
      },
      ''
    );

    expect(sprint.mode).toBe('deterministic');
    expect(sprint.days).toHaveLength(7);
    expect(qa.mode).toBe('deterministic');
    expect(qa.answer.length).toBeGreaterThan(20);
  });
});

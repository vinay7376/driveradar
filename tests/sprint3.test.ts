import { describe, expect, it } from 'vitest';
import { normalizeAshbyJob } from '@/lib/ats-fetchers';
import { DEFAULT_PROFILE } from '@/lib/data';
import { parseRawJobPost } from '@/lib/parser';
import { mergeParsedIntoProfile, parseResumeText } from '@/lib/resume-parser';

describe('parser company-name cleanup regression', () => {
  it('strips parenthetical team size and stage metadata from company title', () => {
    const raw = `ScaleTiny AI (6 employees, Seed)
Backend Engineer (Remote) 2026
CTC: 12 LPA
Node.js, TypeScript, PostgreSQL
hr@scaletiny.ai`;
    const job = parseRawJobPost(raw, 'reg_company');
    expect(job.company).toBe('ScaleTiny AI');
  });
});

describe('Ashby ATS adapter', () => {
  it('normalizes remote Ashby startup postings cleanly', () => {
    const job = normalizeAshbyJob('Supabase', {
      id: 'sup-123',
      title: 'Full-Stack Software Engineer',
      jobUrl: 'https://jobs.ashbyhq.com/supabase/sup-123',
      isRemote: true,
      descriptionPlain: 'TypeScript, React, PostgreSQL, Docker experience needed.',
    });
    expect(job.source).toBe('Ashby');
    expect(job.city).toBe('Remote');
    expect(job.workMode).toBe('Remote');
    expect(job.category).toBe('startup');
    expect(job.isTech).toBe(true);
    expect(job.skills).toEqual(expect.arrayContaining(['TypeScript', 'React', 'PostgreSQL', 'Docker']));
  });

  it('flags non-tech Ashby roles as non-tech', () => {
    const job = normalizeAshbyJob('PostHog', {
      id: 'ph-sales',
      title: 'Account Executive',
      jobUrl: 'https://jobs.ashbyhq.com/posthog/ph-sales',
      isRemote: true,
    });
    expect(job.isTech).toBe(false);
  });
});

describe('resume-parser onboarding engine', () => {
  it('extracts core profile fields, skills, and project titles accurately', () => {
    const raw = `Priya Verma
priya.verma26@gmail.com | +91 98123 45678 | Pune
github.com/priyaverma | linkedin.com/in/priyaverma-dev
B.Tech CSE, Batch 2026 | CGPA: 8.9/10
Skills: Python, Java, React, TypeScript, Docker, Redis, PostgreSQL, AWS, DSA
Projects
CloudWatch Lite | Docker, AWS, Python
- Built metrics pipeline processing 5k events/min`;

    const parsed = parseResumeText(raw);
    expect(parsed.name).toBe('Priya Verma');
    expect(parsed.email).toBe('priya.verma26@gmail.com');
    expect(parsed.phone).toBe('+91 98123 45678');
    expect(parsed.city).toBe('Pune');
    expect(parsed.batch).toBe('2026');
    expect(parsed.cgpa).toBe('8.9/10');
    expect(parsed.github).toBe('github.com/priyaverma');
    expect(parsed.linkedin).toBe('linkedin.com/in/priyaverma-dev');
    expect(parsed.skills).toEqual(expect.arrayContaining(['Python', 'Docker', 'Redis', 'AWS']));
    expect(parsed.detectedProjectTitles).toContain('CloudWatch Lite');
  });

  it('merges parsed fields non-destructively without duplicating skills or losing projects', () => {
    const merged = mergeParsedIntoProfile(DEFAULT_PROFILE, {
      name: 'Priya Verma',
      skills: ['React', 'Docker', 'Redis'],
      detectedProjectTitles: [],
      confidenceNote: 'ok',
    });
    expect(merged.name).toBe('Priya Verma');
    expect(merged.projects).toHaveLength(DEFAULT_PROFILE.projects.length);
    expect(merged.skills.filter((s) => s.toLowerCase() === 'react')).toHaveLength(1);
    expect(merged.skills).toEqual(expect.arrayContaining(['Docker', 'Redis']));
  });

  it('throws on too-short resume text', () => {
    expect(() => parseResumeText('short text')).toThrow();
  });
});

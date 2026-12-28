import { describe, expect, it } from 'vitest';
import { deduplicateJobs, normalizeGreenhouseJob, normalizeLeverPosting } from '@/lib/ats-fetchers';
import { DEFAULT_JOBS, DEFAULT_PROFILE } from '@/lib/data';
import {
  buildTailoredOutput,
  computeJobMatch,
  computeProfileReadiness,
  computeSkillGaps,
  isLikelyBpoTrap,
  rankProjectsForJob,
} from '@/lib/matcher';
import { extractSkills, parseRawJobPost } from '@/lib/parser';

describe('parseRawJobPost', () => {
  it('parses a WhatsApp walk-in tech drive accurately', () => {
    const raw = `MegaWalkIn Alert - PulseStack Systems
Hiring Software Engineer Trainee (2026 / 2025 Batch)
Venue: HITEC City, Hyderabad - Building 9
CTC: 6.5 - 9 LPA
Skills: C++, DSA, React, PostgreSQL, Docker
Bring 2 printed resumes. Email: drives@pulsestack.in`;

    const job = parseRawJobPost(raw, 'test_walkin');
    expect(job.id).toBe('test_walkin');
    expect(job.category).toBe('walkin');
    expect(job.city).toBe('Hyderabad');
    expect(job.workMode).toBe('On-Site');
    expect(job.batch).toEqual(expect.arrayContaining(['2026', '2025']));
    expect(job.skills).toEqual(expect.arrayContaining(['C++', 'DSA', 'React', 'PostgreSQL', 'Docker']));
    expect(job.founderEmail).toBe('drives@pulsestack.in');
    expect(job.isTech).toBe(true);
    expect(job.venue).toContain('HITEC City');
  });

  it('parses an early-stage startup founder post with email and stage', () => {
    const raw = `ScaleTiny AI (6 employees, Seed)
We are hiring a Founding Backend Engineer (Remote) for 2026 batch.
CTC: 12-16 LPA
Need strong Node.js, TypeScript, PostgreSQL, Redis, REST APIs.
Email founder directly: arjun@scaletiny.ai`;

    const job = parseRawJobPost(raw, 'test_startup');
    expect(job.category).toBe('startup');
    expect(job.workMode).toBe('Remote');
    expect(job.stage).toBe('Seed / Early');
    expect(job.teamSize).toBe('6 employees');
    expect(job.founderEmail).toBe('arjun@scaletiny.ai');
    expect(job.isTech).toBe(true);
  });

  it('flags BPO / voice process traps as non-tech', () => {
    const raw = `VoiceStar Walk-In Drive
Hiring IT Associate - International Voice Process / Telecaller in Chennai
Bring resume.`;

    const job = parseRawJobPost(raw, 'test_trap');
    expect(job.isTech).toBe(false);
    expect(job.votes.bpo).toBe(1);
    expect(isLikelyBpoTrap(job)).toBe(true);
  });

  it('throws on empty text', () => {
    expect(() => parseRawJobPost('   ')).toThrow('Job text cannot be empty.');
  });

  it('does not trigger false-positive substring matches in extractSkills', () => {
    expect(extractSkills('JavaScript github.com/user')).toEqual(['JavaScript']);
    expect(extractSkills('Expressway digital SQLite')).toEqual([]);
    expect(extractSkills('Next.js TypeScript PostgreSQL')).toEqual(['TypeScript', 'Next.js', 'PostgreSQL']);
    expect(extractSkills('C++, Java, Git, SQL, Express, Node.js, Golang')).toEqual(
      expect.arrayContaining(['C++', 'Java', 'Git', 'SQL', 'Express', 'Node.js', 'Go'])
    );
  });
});

describe('matcher & truthfulness guardrail', () => {
  it('computes profile readiness at 100% for complete default profile', () => {
    expect(computeProfileReadiness(DEFAULT_PROFILE)).toBe(100);
  });

  it('never leaks missing JD skills into tailored resume summary, prioritized skills, or cold email', () => {
    const job = DEFAULT_JOBS.find((j) => j.id === 'j5')!; // Requires Java, Kubernetes (NOT in Aarav's profile!)
    const tailored = buildTailoredOutput(job, DEFAULT_PROFILE, ['p1', 'p2']);

    expect(tailored.missingSkills).toEqual(expect.arrayContaining(['Java', 'Kubernetes']));
    expect(tailored.prioritizedSkills).not.toContain('Java');
    expect(tailored.prioritizedSkills).not.toContain('Kubernetes');
    expect(tailored.summary).not.toContain('Kubernetes');
    expect(tailored.coldEmailBody).not.toContain('Kubernetes');
    expect(tailored.afterScore).toBeGreaterThanOrEqual(tailored.beforeScore);
    expect(tailored.afterScore).toBeLessThanOrEqual(96);
  });

  it('ranks projects with highest JD skill overlap first', () => {
    const frontendJob = DEFAULT_JOBS.find((j) => j.id === 'j3')!; // React, TypeScript, Tailwind CSS, Next.js, REST APIs
    const ranked = rankProjectsForJob(frontendJob, DEFAULT_PROFILE.projects);
    expect(ranked[0].relevanceCount).toBeGreaterThanOrEqual(ranked[1].relevanceCount);
  });

  it('deduplicates repeated skills in match calculation', () => {
    const result = computeJobMatch(
      { skills: ['React', 'react', 'Docker'] },
      { skills: ['React'] }
    );
    expect(result.matched).toEqual(['React']);
    expect(result.missing).toEqual(['Docker']);
    expect(result.score).toBe(50);
  });

  it('computes skill gaps only from tech non-trap jobs', () => {
    const gaps = computeSkillGaps(DEFAULT_JOBS, DEFAULT_PROFILE);
    const gapNames = gaps.map((g) => g.skill);
    expect(gapNames).toContain('Docker');
    expect(gapNames).toContain('Redis');
    expect(gapNames).not.toContain('Communication'); // From BPO trap j9!
  });
});

describe('ATS adapters & deduplication', () => {
  it('normalizes Greenhouse and Lever job payloads cleanly', () => {
    const gh = normalizeGreenhouseJob('Razorpay', {
      id: 42,
      title: 'SDE Intern',
      absolute_url: 'https://boards.greenhouse.io/razorpay/jobs/42',
      location: { name: 'Bengaluru' },
      content: '<p>TypeScript PostgreSQL Docker</p>',
    });
    expect(gh.source).toBe('Greenhouse');
    expect(gh.category).toBe('campus');
    expect(gh.city).toBe('Bengaluru');
    expect(gh.skills).toEqual(expect.arrayContaining(['TypeScript', 'PostgreSQL', 'Docker']));

    const lv = normalizeLeverPosting('Zeta Core', {
      id: 'z-1',
      text: 'Backend Engineer',
      hostedUrl: 'https://jobs.lever.co/zetacore/z-1',
      categories: { location: 'Hyderabad' },
      descriptionPlain: 'Node.js Redis PostgreSQL',
    });
    expect(lv.source).toBe('Lever');
    expect(lv.city).toBe('Hyderabad');
    expect(lv.skills).toEqual(expect.arrayContaining(['Node.js', 'Redis', 'PostgreSQL']));
  });

  it('keeps the record with higher community trust when deduplicating', () => {
    const lowTrust = { ...DEFAULT_JOBS[0], id: 'dup_low', votes: { active: 1, oa: 0, bpo: 0, closed: 0 } };
    const highTrust = { ...DEFAULT_JOBS[0], id: 'dup_high', votes: { active: 25, oa: 8, bpo: 0, closed: 0 } };
    const deduped = deduplicateJobs([lowTrust, highTrust]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('dup_high');
  });

  it('merges manual/seeded job with Greenhouse ATS duplicate and preserves applyUrl', () => {
    const seeded = DEFAULT_JOBS.find((j) => j.id === 'j4')!; // Razorpay SDE Intern — Backend Platform (no externalKey)
    const ghSync = normalizeGreenhouseJob('Razorpay', {
      id: 901234,
      title: 'SDE Intern — Backend Platform',
      absolute_url: 'https://boards.greenhouse.io/razorpay/jobs/901234',
      location: { name: 'Bengaluru, India' },
      content: '<p>DSA PostgreSQL Docker</p>',
    });
    const deduped = deduplicateJobs([seeded, ghSync]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe('j4');
    expect(deduped[0].applyUrl).toBe('https://boards.greenhouse.io/razorpay/jobs/901234');
    expect(deduped[0].externalKey).toBe('greenhouse:razorpay:901234');
  });
});

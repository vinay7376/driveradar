import { describe, expect, it } from 'vitest';
import {
  detectUnverifiedSkillMentions,
  generateTailoredPitch,
  sanitizeUnverifiedClaims,
} from '@/lib/ai-provider';
import {
  getProfileValueForKey,
  matchFieldToProfileKey,
  planAutofill,
} from '@/lib/autofill-matcher';
import { DEFAULT_JOBS, DEFAULT_PROFILE } from '@/lib/data';
import { buildJobFromFounderPost } from '@/lib/founder-post';

describe('autofill-matcher (Greenhouse / Lever / Workday / Google Forms)', () => {
  it('matches common ATS field labels, types, and names accurately', () => {
    expect(matchFieldToProfileKey({ label: 'First Name *', id: 'first_name' })).toBe('firstName');
    expect(matchFieldToProfileKey({ label: 'Last Name', id: 'last_name' })).toBe('lastName');
    expect(matchFieldToProfileKey({ type: 'email', placeholder: 'Enter email' })).toBe('email');
    expect(matchFieldToProfileKey({ type: 'tel', name: 'phone_number' })).toBe('phone');
    expect(matchFieldToProfileKey({ label: 'LinkedIn Profile URL' })).toBe('linkedin');
    expect(matchFieldToProfileKey({ label: 'GitHub URL' })).toBe('github');
    expect(matchFieldToProfileKey({ label: 'Graduation Year / Batch' })).toBe('batch');
    expect(matchFieldToProfileKey({ label: 'College / University' })).toBe('college');
    expect(matchFieldToProfileKey({ label: 'Expected CTC (LPA)' })).toBe('expectedCtc');
    expect(matchFieldToProfileKey({ label: 'Notice Period / Availability' })).toBe('notice');
    expect(matchFieldToProfileKey({ label: 'Current City' })).toBe('city');
    expect(matchFieldToProfileKey({ label: 'CGPA / Percentage' })).toBe('cgpa');
  });

  it('returns null for unrecognized custom essay fields', () => {
    expect(matchFieldToProfileKey({ label: 'Describe your proudest hackathon moment' })).toBeNull();
  });

  it('splits full name into first/last and normalizes URLs with https://', () => {
    expect(getProfileValueForKey(DEFAULT_PROFILE, 'firstName')).toBe('Aarav');
    expect(getProfileValueForKey(DEFAULT_PROFILE, 'lastName')).toBe('Sharma');
    expect(getProfileValueForKey(DEFAULT_PROFILE, 'github')).toBe('https://github.com/aarav-dev');
    expect(getProfileValueForKey(DEFAULT_PROFILE, 'linkedin')).toBe('https://linkedin.com/in/aaravsharma-cse');
  });

  it('builds a clean autofill plan skipping unknown or empty fields', () => {
    const plan = planAutofill(
      [
        { label: 'Full Name' },
        { type: 'email' },
        { label: 'Portfolio Website' }, // empty in default profile
        { label: 'Random essay question' },
      ],
      DEFAULT_PROFILE
    );
    expect(plan).toHaveLength(2);
    expect(plan[0]).toEqual({ index: 0, key: 'name', value: 'Aarav Sharma' });
    expect(plan[1]).toEqual({ index: 1, key: 'email', value: DEFAULT_PROFILE.email });
  });
});

describe('ai-provider truthfulness guardrail', () => {
  it('flags hallucinated unverified JD skills inside AI output', () => {
    const job = DEFAULT_JOBS.find((j) => j.id === 'j5')!; // Requires Java, Kubernetes
    const badOutput = 'Experienced software engineer building microservices with Kubernetes, Java, and PostgreSQL.';
    const blocked = detectUnverifiedSkillMentions(badOutput, job, DEFAULT_PROFILE);
    expect(blocked).toEqual(expect.arrayContaining(['Java', 'Kubernetes']));
    expect(blocked).not.toContain('PostgreSQL');
  });

  it('sanitizes blocked unverified claims cleanly including C++ and dotted skills', () => {
    const cleaned = sanitizeUnverifiedClaims(
      'Built APIs using PostgreSQL, Docker, C++, Next.js and Kubernetes.',
      ['Docker', 'C++', 'Next.js', 'Kubernetes']
    );
    expect(cleaned).not.toMatch(/Docker|Kubernetes|C\+\+|Next\.js/i);
    expect(cleaned).toContain('PostgreSQL');
  });

  it('runs deterministic truthful mode safely when GEMINI_API_KEY is absent', async () => {
    const job = DEFAULT_JOBS.find((j) => j.id === 'j1')!; // Requires Redis, Docker (missing)
    const result = await generateTailoredPitch(job, DEFAULT_PROFILE, ['p1', 'p3'], '');
    expect(result.mode).toBe('deterministic');
    expect(result.blockedUnverifiedMentions).toHaveLength(0);
    expect(result.summary).not.toContain('Redis');
    expect(result.summary).not.toContain('Docker');
    expect(result.coldEmailBody).toContain('FinStack Labs');
  });
});

describe('founder-post builder & BPO trap screening', () => {
  it('builds a verified early-stage startup posting cleanly', () => {
    const job = buildJobFromFounderPost(
      {
        company: 'TinyStack AI',
        role: 'Founding Backend Engineer',
        postType: 'startup',
        city: 'Bengaluru',
        workMode: 'Hybrid',
        ctc: '10-14 LPA',
        batches: ['2026'],
        skillsText: 'Node.js, TypeScript, PostgreSQL, Redis',
        contactEmail: 'founders@tinystack.ai',
        teamSize: '5 employees',
        description: 'Build reliable API pipelines with our founding engineering team.',
      },
      'fp_test_1'
    );
    expect(job.id).toBe('fp_test_1');
    expect(job.source).toBe('Founder Quick-Post');
    expect(job.teamSize).toBe('5 employees');
    expect(job.isTech).toBe(true);
    expect(job.skills).toEqual(['Node.js', 'TypeScript', 'PostgreSQL', 'Redis']);
  });

  it('auto-flags disguised BPO / voice process founder posts', () => {
    const job = buildJobFromFounderPost(
      {
        company: 'CallHub Corp',
        role: 'IT Associate Trainee',
        postType: 'walkin',
        city: 'Noida / NCR',
        workMode: 'On-Site',
        ctc: '3 LPA',
        batches: ['2026'],
        skillsText: 'Communication',
        contactEmail: 'hr@callhub.example',
        description: 'International voice process and telecaller walk-in interview with rotational shifts.',
      },
      'fp_test_trap'
    );
    expect(job.isTech).toBe(false);
    expect(job.votes.bpo).toBe(1);
  });
});

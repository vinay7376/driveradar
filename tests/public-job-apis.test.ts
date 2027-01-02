import { describe, expect, it } from 'vitest';
import {
  deduplicateJobs,
  normalizeAdzunaJob,
  normalizeArbeitnowJob,
  normalizeRemotiveJob,
} from '@/lib/ats-fetchers';

describe('public job API normalizers (Remotive, Arbeitnow & Adzuna India)', () => {
  it('normalizes Remotive remote software jobs cleanly', () => {
    const job = normalizeRemotiveJob({
      id: 99123,
      title: 'Junior Full Stack Engineer',
      company_name: 'Acme Remote',
      url: 'https://remotive.com/remote-jobs/software-dev/junior-99123',
      candidate_required_location: 'Worldwide',
      publication_date: '2027-01-01T10:00:00',
      salary: '$40k - $60k',
      description: '<p>Build APIs with React, Node.js, and PostgreSQL.</p>',
    });

    expect(job.id).toBe('rm_99123');
    expect(job.source).toBe('Remotive');
    expect(job.workMode).toBe('Remote');
    expect(job.city).toBe('Remote');
    expect(job.ctc).toBe('$40k - $60k');
    expect(job.isTech).toBe(true);
    expect(job.skills).toEqual(expect.arrayContaining(['React', 'Node.js', 'PostgreSQL']));
  });

  it('normalizes Arbeitnow jobs and converts unix timestamp', () => {
    const job = normalizeArbeitnowJob({
      slug: 'software-engineer-intern-remote-42',
      title: 'Software Engineer Intern',
      company_name: 'NovaTech',
      url: 'https://www.arbeitnow.com/jobs/novatech/swe-intern-42',
      location: 'Bengaluru',
      remote: false,
      created_at: 1798882813,
      description: 'TypeScript & SQL backend internship.',
    });

    expect(job.source).toBe('Arbeitnow');
    expect(job.category).toBe('campus');
    expect(job.city).toBe('Bengaluru');
    expect(job.isTech).toBe(true);
    expect(job.postedAt).toBe(new Date(1798882813 * 1000).toISOString());
    expect(deduplicateJobs([job, { ...job, id: 'dup' }])).toHaveLength(1);
  });

  it('normalizes Adzuna India jobs with INR LPA formatting', () => {
    const job = normalizeAdzunaJob({
      id: 'in-7788',
      title: 'Associate Software Engineer',
      redirect_url: 'https://www.adzuna.in/details/in-7788',
      created: '2027-01-02T08:00:00Z',
      salary_min: 450000,
      salary_max: 800000,
      company: { display_name: 'Infosys' },
      location: { display_name: 'Hyderabad, Telangana' },
      description: 'Java, Spring Boot, and SQL development in Hybrid mode.',
    });

    expect(job.id).toBe('az_in-7788');
    expect(job.source).toBe('Adzuna India');
    expect(job.company).toBe('Infosys');
    expect(job.city).toBe('Hyderabad');
    expect(job.workMode).toBe('Hybrid');
    expect(job.ctc).toBe('₹4.5–8 LPA');
    expect(job.isTech).toBe(true);
  });
});

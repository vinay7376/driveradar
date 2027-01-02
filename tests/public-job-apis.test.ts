import { describe, expect, it } from 'vitest';
import {
  deduplicateJobs,
  normalizeArbeitnowJob,
  normalizeHimalayasJob,
  normalizeJobicyJob,
  normalizeRemotiveJob,
  normalizeSmartRecruitersJob,
} from '@/lib/ats-fetchers';

describe('public job API normalizers (Remotive, Arbeitnow, SmartRecruiters, Jobicy & Himalayas)', () => {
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

  it('normalizes SmartRecruiters postings cleanly', () => {
    const job = normalizeSmartRecruitersJob('Freshworks', 'Freshworks', {
      id: '744000012345',
      name: 'Graduate Software Engineer',
      releasedDate: '2027-01-02T08:00:00.000Z',
      location: {
        city: 'Chennai',
        country: 'in',
        hybrid: true,
        fullLocation: 'Chennai, India',
      },
      company: {
        identifier: 'Freshworks',
        name: 'Freshworks',
      },
    });

    expect(job.id).toBe('sr_freshworks_744000012345');
    expect(job.source).toBe('SmartRecruiters');
    expect(job.category).toBe('campus');
    expect(job.city).toBe('Chennai');
    expect(job.workMode).toBe('Hybrid');
    expect(job.applyUrl).toBe('https://jobs.smartrecruiters.com/Freshworks/744000012345');
    expect(job.isTech).toBe(true);
    expect(job.postedAt).toBe('2027-01-02T08:00:00.000Z');
  });

  it('normalizes Jobicy remote jobs cleanly', () => {
    const job = normalizeJobicyJob({
      id: 88210,
      jobTitle: 'Junior Backend Developer',
      companyName: 'CloudOrbit',
      url: 'https://jobicy.com/jobs/88210-junior-backend-developer',
      jobGeo: 'Worldwide',
      pubDate: '2027-01-01T12:30:00Z',
      jobDescription: '<p>Work with Python, Docker, and PostgreSQL.</p>',
    });

    expect(job.id).toBe('jc_88210');
    expect(job.source).toBe('Jobicy');
    expect(job.category).toBe('campus');
    expect(job.city).toBe('Remote');
    expect(job.workMode).toBe('Remote');
    expect(job.isTech).toBe(true);
    expect(job.skills).toEqual(expect.arrayContaining(['Python', 'Docker', 'PostgreSQL']));
  });

  it('normalizes Himalayas remote jobs and converts unix timestamp', () => {
    const job = normalizeHimalayasJob({
      guid: 'https://himalayas.app/companies/acme/jobs/frontend-engineer-2027',
      title: 'Frontend Engineer Intern',
      companyName: 'Acme AI',
      applicationLink: 'https://himalayas.app/companies/acme/jobs/frontend-engineer-2027',
      locationRestrictions: ['Worldwide'],
      pubDate: 1798882813,
      description: '<p>Build dashboards with React and TypeScript.</p>',
    });

    expect(job.id).toBe('hm_frontend-engineer-2027');
    expect(job.source).toBe('Himalayas');
    expect(job.category).toBe('campus');
    expect(job.city).toBe('Remote');
    expect(job.workMode).toBe('Remote');
    expect(job.isTech).toBe(true);
    expect(job.postedAt).toBe(new Date(1798882813 * 1000).toISOString());
    expect(job.skills).toEqual(expect.arrayContaining(['React', 'TypeScript']));
  });
});

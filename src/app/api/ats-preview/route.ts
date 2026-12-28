import { NextResponse } from 'next/server';
import { deduplicateJobs, normalizeGreenhouseJob, normalizeLeverPosting } from '@/lib/ats-fetchers';
import { DEFAULT_JOBS } from '@/lib/data';

export async function GET() {
  // Real normalizer demonstration over structured ATS payloads (no external scraping calls during offline build).
  const normalizedSamples = [
    normalizeGreenhouseJob('Razorpay', {
      id: 901234,
      title: 'SDE Intern — Backend Platform',
      absolute_url: 'https://boards.greenhouse.io/razorpay/jobs/901234',
      location: { name: 'Bengaluru, India' },
      content: '<p>Seeking 2026/2027 B.Tech CSE candidates skilled in DSA, PostgreSQL, Docker, REST APIs.</p>',
    }),
    normalizeLeverPosting('Zeta Core', {
      id: 'lv-abc-01',
      text: 'Associate Software Engineer (Off-Campus)',
      hostedUrl: 'https://jobs.lever.co/zetacore/lv-abc-01',
      categories: { location: 'Hyderabad, India', commitment: 'Full-time' },
      descriptionPlain: 'Hiring 2026 batch engineers with C++, DSA, Java, PostgreSQL, Kubernetes.',
    }),
  ];

  const merged = deduplicateJobs([...DEFAULT_JOBS, ...normalizedSamples]);

  return NextResponse.json({
    ok: true,
    rawCount: DEFAULT_JOBS.length + normalizedSamples.length,
    dedupedCount: merged.length,
    sampleAdapters: ['greenhouse', 'lever'],
  });
}

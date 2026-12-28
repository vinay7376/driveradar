import type { JobOpportunity, MasterProfile } from './types';

export interface EligibilityCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface EligibilityResult {
  eligible: boolean;
  status: 'eligible' | 'check' | 'ineligible';
  checks: EligibilityCheck[];
  reasons: string[];
}

export function parseNumericCgpa(raw: string): number | null {
  const match = raw.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = Number.parseFloat(match[1]);
  if (!Number.isFinite(val) || val < 0 || val > 10) return null;
  return val;
}

export function inferEmploymentType(job: Pick<JobOpportunity, 'role' | 'employmentType'>): 'internship' | 'fulltime' {
  if (job.employmentType) return job.employmentType;
  return /\bintern(ship)?\b/i.test(job.role) ? 'internship' : 'fulltime';
}

export function evaluateEligibility(
  job: Pick<JobOpportunity, 'role' | 'batch' | 'city' | 'workMode' | 'minCgpa' | 'eligibleBranches' | 'isTech'>,
  profile: Pick<MasterProfile, 'batch' | 'cgpa' | 'city' | 'college'>
): EligibilityResult {
  const checks: EligibilityCheck[] = [];
  const reasons: string[] = [];

  // 1. Batch eligibility (hard check)
  const batchOk = job.batch.length === 0 || job.batch.includes(profile.batch);
  checks.push({
    label: 'Batch',
    passed: batchOk,
    detail: batchOk
      ? `Matches ${profile.batch} batch`
      : `Requires ${job.batch.join('/')} (yours: ${profile.batch})`,
  });
  if (!batchOk) reasons.push(`Batch mismatch (${job.batch.join('/')} required)`);

  // 2. CGPA eligibility (hard check when minCgpa is specified)
  const studentCgpa = parseNumericCgpa(profile.cgpa);
  if (typeof job.minCgpa === 'number') {
    const cgpaOk = studentCgpa !== null && studentCgpa >= job.minCgpa;
    checks.push({
      label: 'CGPA',
      passed: cgpaOk,
      detail:
        studentCgpa === null
          ? `Requires ${job.minCgpa}+ (update your CGPA)`
          : cgpaOk
            ? `${studentCgpa} meets ${job.minCgpa}+ cutoff`
            : `${studentCgpa} is below ${job.minCgpa}+ cutoff`,
    });
    if (!cgpaOk) reasons.push(`CGPA below ${job.minCgpa}+`);
  } else {
    checks.push({
      label: 'CGPA',
      passed: true,
      detail: 'No strict cutoff listed',
    });
  }

  // 3. Branch eligibility (soft/hard check when specified)
  if (job.eligibleBranches && job.eligibleBranches.length > 0) {
    const collegeLower = profile.college.toLowerCase();
    const branchOk = job.eligibleBranches.some((b) => collegeLower.includes(b.toLowerCase())) ||
      (collegeLower.includes('computer science') && job.eligibleBranches.some((b) => ['cs', 'cse', 'it'].includes(b.toLowerCase())));
    checks.push({
      label: 'Branch',
      passed: branchOk,
      detail: branchOk ? 'CS/IT branch matches' : `Listed for: ${job.eligibleBranches.join(', ')}`,
    });
    if (!branchOk) reasons.push(`Check branch (${job.eligibleBranches.join('/')})`);
  }

  // 4. Location alignment (soft info check — students can relocate!)
  const locOk = job.workMode === 'Remote' || job.city.toLowerCase() === profile.city.toLowerCase();
  checks.push({
    label: 'Location',
    passed: locOk,
    detail: locOk
      ? `${job.workMode === 'Remote' ? 'Remote friendly' : `In ${job.city}`}`
      : `In ${job.city} (${job.workMode}) — relocation needed`,
  });

  const hardFail = !batchOk || (typeof job.minCgpa === 'number' && studentCgpa !== null && studentCgpa < job.minCgpa);
  const softIssue = checks.some((c) => !c.passed && c.label !== 'Location');

  const status: EligibilityResult['status'] = hardFail ? 'ineligible' : softIssue ? 'check' : 'eligible';
  return {
    eligible: status === 'eligible',
    status,
    checks,
    reasons,
  };
}

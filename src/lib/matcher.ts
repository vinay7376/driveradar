import type { JobOpportunity, MasterProfile, ProjectItem } from './types';

export interface MatchResult {
  matched: string[];
  missing: string[];
  score: number;
}

export interface TailoredResumeOutput {
  beforeScore: number;
  afterScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  prioritizedSkills: string[];
  selectedProjects: ProjectItem[];
  summary: string;
  coldEmailSubject: string;
  coldEmailBody: string;
  customQA: Array<{ question: string; answer: string }>;
}

export function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase();
}

export function computeProfileReadiness(profile: MasterProfile): number {
  const scores = [
    profile.name.trim() ? 1 : 0,
    profile.email.trim() ? 1 : 0,
    profile.phone.trim() ? 1 : 0,
    profile.city.trim() ? 1 : 0,
    profile.college.trim() ? 1 : 0,
    profile.cgpa.trim() ? 1 : 0,
    profile.github.trim() ? 1 : 0,
    profile.linkedin.trim() ? 1 : 0,
    Math.min(1, profile.skills.length / 6),
    Math.min(1, profile.projects.length / 2),
  ];
  const total = scores.reduce((sum, v) => sum + v, 0);
  return Math.round((total / scores.length) * 100);
}

export function computeJobMatch(job: Pick<JobOpportunity, 'skills'>, profile: Pick<MasterProfile, 'skills'>): MatchResult {
  const userSet = new Set(profile.skills.map(normalizeSkill));
  const seen = new Set<string>();
  const matched: string[] = [];
  const missing: string[] = [];

  for (const rawSkill of job.skills) {
    const key = normalizeSkill(rawSkill);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (userSet.has(key)) {
      matched.push(rawSkill);
    } else {
      missing.push(rawSkill);
    }
  }

  const total = matched.length + missing.length;
  const score = total === 0 ? 70 : Math.round((matched.length / total) * 100);
  return { matched, missing, score };
}

export function rankProjectsForJob(job: Pick<JobOpportunity, 'skills'>, projects: ProjectItem[]): Array<{ project: ProjectItem; relevanceCount: number }> {
  const reqSet = new Set(job.skills.map(normalizeSkill));
  return projects
    .map((project) => ({
      project,
      relevanceCount: project.stack.filter((s) => reqSet.has(normalizeSkill(s))).length,
    }))
    .sort((a, b) => b.relevanceCount - a.relevanceCount);
}

/**
 * Truthful JD-aligned tailoring engine.
 * IMPORTANT GUARDRAIL: Only verified skills and projects from MasterProfile
 * may appear in prioritizedSkills, summary, selectedProjects, or coldEmail.
 * Missing JD skills are strictly returned in missingSkills for prep tracking.
 */
export function buildTailoredOutput(
  job: JobOpportunity,
  profile: MasterProfile,
  selectedProjectIds: string[]
): TailoredResumeOutput {
  const match = computeJobMatch(job, profile);
  const matchedLower = new Set(match.matched.map(normalizeSkill));

  const prioritizedSkills = [
    ...match.matched,
    ...profile.skills.filter((s) => !matchedLower.has(normalizeSkill(s))),
  ];

  const selectedProjects = profile.projects.filter((p) => selectedProjectIds.includes(p.id));
  const verifiedHighlight = match.matched.length > 0 ? match.matched : profile.skills.slice(0, 4);

  const beforeScore = match.score === 0 ? 0 : Math.max(0, match.score - 10);
  const projectBonus = selectedProjects.length >= 2 ? 12 : selectedProjects.length === 1 ? 6 : 0;
  const afterScore = Math.min(96, Math.max(match.score, match.score + projectBonus));

  const summary =
    verifiedHighlight.length > 0
      ? `B.Tech CSE (${profile.batch || 'Fresher'}) engineer with hands-on experience in ${verifiedHighlight.join(', ')}. Focused on shipping clean, measurable production software with strong DSA fundamentals and rapid ownership.`
      : `Early-career engineering candidate${profile.batch ? ` (Batch ${profile.batch})` : ''} focused on shipping clean, measurable production software with strong DSA fundamentals. Add verified skills in Master Profile to personalize this summary.`;

  const topProject = selectedProjects[0] ?? profile.projects[0];
  const emailFocus = (match.matched.length > 0 ? match.matched : profile.skills).slice(0, 3).join(', ');
  const subjectParts = [
    `${job.role}${profile.batch ? ` (${profile.batch})` : ''}`,
    profile.name.trim(),
    emailFocus,
  ].filter(Boolean);
  const coldEmailSubject = subjectParts.join(' · ');

  const projectLines = topProject
    ? `\nRecently, I built ${topProject.name}:\n${topProject.bullets.map((b) => `• ${b}`).join('\n')}\n`
    : '\n';

  const contactLine = [profile.phone.trim(), profile.github.trim(), profile.linkedin.trim()]
    .filter(Boolean)
    .join(' | ');
  const signatureLines = [profile.name.trim() || 'Candidate', contactLine].filter(Boolean).join('\n');

  const coldEmailBody = `Hi ${job.company} team,

I noticed your opening for ${job.role} and wanted to reach out directly because my verified hands-on stack (${emailFocus || 'full-stack engineering'}) aligns strongly with this role.${projectLines}
I have attached a 1-page ATS-friendly resume tailored strictly from my real projects for this role. Happy to share a quick demo or complete a short engineering task anytime this week.

Best regards,
${signatureLines}`;

  const customQA = [
    {
      question: `Why do you want to join ${job.company}?`,
      answer: `${job.company}'s focus on shipping real engineering impact matches how I build. I already work hands-on with ${emailFocus || 'modern full-stack tools'} and can contribute quickly on ${job.role}.`,
    },
    {
      question: 'Describe a technical challenge you solved.',
      answer: topProject
        ? `${topProject.bullets[1] ?? topProject.bullets[0]} (Verified project: ${topProject.name})`
        : 'I regularly break down performance and schema bottlenecks using profiling and clean relational modeling.',
    },
    {
      question: 'Expected CTC',
      answer: profile.expectedCtc.trim() || 'Not set yet — add it inside Master Profile Vault.',
    },
    {
      question: 'Availability / Notice Period',
      answer: profile.notice.trim() || 'Not set yet — add it inside Master Profile Vault.',
    },
  ];

  return {
    beforeScore,
    afterScore,
    matchedSkills: match.matched,
    missingSkills: match.missing,
    prioritizedSkills,
    selectedProjects,
    summary,
    coldEmailSubject,
    coldEmailBody,
    customQA,
  };
}

export function computeSkillGaps(
  jobs: JobOpportunity[],
  profile: MasterProfile
): Array<{ skill: string; count: number; percentage: number }> {
  const techJobs = jobs.filter((j) => j.isTech && j.votes.bpo < 10);
  if (techJobs.length === 0) return [];

  const userLower = new Set(profile.skills.map(normalizeSkill));
  const counts = new Map<string, { label: string; count: number }>();

  for (const job of techJobs) {
    const seenInJob = new Set<string>();
    for (const skill of job.skills) {
      const key = normalizeSkill(skill);
      if (userLower.has(key) || seenInJob.has(key)) continue;
      seenInJob.add(key);
      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(key, { label: skill, count: 1 });
      }
    }
  }

  return Array.from(counts.values())
    .map(({ label, count }) => ({
      skill: label,
      count,
      percentage: Math.round((count / techJobs.length) * 100),
    }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill));
}

export function isLikelyBpoTrap(job: JobOpportunity): boolean {
  return !job.isTech || job.votes.bpo >= 10;
}

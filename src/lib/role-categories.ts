import type { JobOpportunity } from './types';

export interface RoleCategoryDef {
  slug: string;
  title: string;
  shortLabel: string;
  description: string;
  pattern: RegExp;
  skillsHint: string[];
}

export const ROLE_CATEGORIES: RoleCategoryDef[] = [
  {
    slug: 'software-engineer',
    title: 'Software Engineer & SDE Jobs',
    shortLabel: 'SDE / SWE',
    description: 'Verified entry-level and early-career Software Engineer, SDE, and New Grad roles hiring in India and remote.',
    pattern: /\b(software engineer|sde|software developer|graduate engineer|new grad|member of technical staff|mts)\b/i,
    skillsHint: ['DSA', 'TypeScript', 'Python', 'Java', 'Git'],
  },
  {
    slug: 'internships',
    title: 'Engineering & Tech Internships',
    shortLabel: 'Internships',
    description: 'Live software, backend, frontend, and AI/ML internships for 2026 & 2027 batch students across India and remote.',
    pattern: /\b(intern|internship|trainee|apprentice|student)\b/i,
    skillsHint: ['DSA', 'React', 'Python', 'SQL', 'Git'],
  },
  {
    slug: 'backend',
    title: 'Backend Engineer Jobs',
    shortLabel: 'Backend',
    description: 'Live Backend, API, Distributed Systems, and Platform Engineering roles from verified ATS boards.',
    pattern: /\b(backend|back-end|back end|api engineer|node|golang|go engineer|python engineer|java engineer|distributed systems)\b/i,
    skillsHint: ['Node.js', 'PostgreSQL', 'Go', 'Python', 'Redis'],
  },
  {
    slug: 'frontend',
    title: 'Frontend & UI Engineer Jobs',
    shortLabel: 'Frontend',
    description: 'Verified Frontend, React, Next.js, and Web UI engineering roles hiring in India and globally remote.',
    pattern: /\b(frontend|front-end|front end|ui engineer|react|next\.js|web engineer)\b/i,
    skillsHint: ['React', 'TypeScript', 'Next.js', 'Tailwind', 'CSS'],
  },
  {
    slug: 'full-stack',
    title: 'Full-Stack Engineer Jobs',
    shortLabel: 'Full-Stack',
    description: 'Live Full-Stack engineering openings at product companies, fintechs, and fast-growing startups.',
    pattern: /\b(full[\s-]?stack|product engineer|web developer)\b/i,
    skillsHint: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Next.js'],
  },
  {
    slug: 'data-ai',
    title: 'Data, ML & AI Engineer Jobs',
    shortLabel: 'Data & AI',
    description: 'Verified Data Engineering, Machine Learning, Analytics, and Applied AI roles hiring right now.',
    pattern: /\b(data|machine learning|ml engineer|ai engineer|llm|analytics|scientist|applied ai)\b/i,
    skillsHint: ['Python', 'SQL', 'PyTorch', 'LLMs', 'Spark'],
  },
  {
    slug: 'devops-cloud',
    title: 'DevOps, Cloud & SRE Jobs',
    shortLabel: 'DevOps / SRE',
    description: 'Live Cloud Infrastructure, DevOps, SRE, and Security Engineering openings from verified boards.',
    pattern: /\b(devops|sre|site reliability|cloud|infrastructure|security engineer|platform engineer)\b/i,
    skillsHint: ['Docker', 'Kubernetes', 'AWS', 'Terraform', 'Linux'],
  },
  {
    slug: 'mobile',
    title: 'Android, iOS & Mobile Jobs',
    shortLabel: 'Mobile',
    description: 'Verified Android, iOS, React Native, and Flutter roles at Indian unicorns and remote startups.',
    pattern: /\b(mobile|android|ios|flutter|react native|kotlin|swift)\b/i,
    skillsHint: ['Kotlin', 'Swift', 'React Native', 'Flutter', 'REST'],
  },
];

export function getRoleCategory(slug: string): RoleCategoryDef | undefined {
  return ROLE_CATEGORIES.find((c) => c.slug === slug.toLowerCase());
}

export function matchesRoleCategory(job: JobOpportunity, category: RoleCategoryDef): boolean {
  if (!job.isTech) return false;
  if (category.slug === 'internships' && job.employmentType === 'internship') return true;
  return category.pattern.test(`${job.role} ${job.description.slice(0, 120)}`);
}

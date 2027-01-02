import { z } from 'zod';

export const SprintDaySchema = z.object({
  day: z.number().int().min(1).max(7),
  title: z.string().min(3),
  focusSkill: z.string().min(1),
  task: z.string().min(8),
  deliverable: z.string().min(5),
});
export type SprintDay = z.infer<typeof SprintDaySchema>;

export const PrepSprintRequestSchema = z.object({
  action: z.literal('sprint'),
  targetRole: z.string().max(120).default('Software Engineer'),
  missingSkills: z.array(z.string().min(1).max(50)).max(10).default([]),
  currentSkills: z.array(z.string().min(1).max(50)).max(40).default([]),
});
export type PrepSprintRequest = z.infer<typeof PrepSprintRequestSchema>;

export const PrepSprintResultSchema = z.object({
  mode: z.enum(['gemini', 'deterministic']),
  headline: z.string().min(5),
  days: z.array(SprintDaySchema).length(7),
});
export type PrepSprintResult = z.infer<typeof PrepSprintResultSchema>;

export const PortalAnswerRequestSchema = z.object({
  action: z.literal('portal_answer'),
  company: z.string().min(1).max(120),
  role: z.string().min(1).max(140),
  question: z.string().min(5, 'Enter a question from the application form (5+ characters).').max(600),
  jdSummary: z.string().max(2500).default(''),
  candidateName: z.string().max(100).default(''),
  verifiedSkills: z.array(z.string()).max(40).default([]),
  projects: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        stack: z.array(z.string()).max(15).default([]),
        bullets: z.array(z.string()).max(6).default([]),
      })
    )
    .max(5)
    .default([]),
});
export type PortalAnswerRequest = z.infer<typeof PortalAnswerRequestSchema>;

export const PortalAnswerResultSchema = z.object({
  mode: z.enum(['gemini', 'deterministic']),
  answer: z.string().min(15),
  usedProjects: z.array(z.string()).default([]),
});
export type PortalAnswerResult = z.infer<typeof PortalAnswerResultSchema>;

export const AiAssistantRequestSchema = z.discriminatedUnion('action', [
  PrepSprintRequestSchema,
  PortalAnswerRequestSchema,
]);

export function buildFallbackSprint(input: PrepSprintRequest): PrepSprintResult {
  const s1 = input.missingSkills[0] ?? 'DSA & Problem Solving';
  const s2 = input.missingSkills[1] ?? 'SQL & Database Indexing';
  const s3 = input.missingSkills[2] ?? 'System Design Basics';

  const days: SprintDay[] = [
    {
      day: 1,
      title: `Core Concepts: ${s1}`,
      focusSkill: s1,
      task: `Learn the core primitives, official quickstart, and top 3 interview questions for ${s1}.`,
      deliverable: `1-page crisp notes covering key concepts in ${s1}`,
    },
    {
      day: 2,
      title: `Hands-On Mini Lab: ${s1}`,
      focusSkill: s1,
      task: `Integrate ${s1} into a small standalone demo or branch of an existing project.`,
      deliverable: `Working code commit pushed to GitHub using ${s1}`,
    },
    {
      day: 3,
      title: `Core Concepts: ${s2}`,
      focusSkill: s2,
      task: `Study core patterns, tradeoffs, and common fresher mistakes in ${s2}.`,
      deliverable: `Summary sheet + 3 solved practice exercises on ${s2}`,
    },
    {
      day: 4,
      title: `Build & Test: ${s2}`,
      focusSkill: s2,
      task: `Add a real feature using ${s2} and write basic tests or verify edge cases.`,
      deliverable: `Verified feature demo + short README note`,
    },
    {
      day: 5,
      title: `Deep Dive: ${s3}`,
      focusSkill: s3,
      task: `Practice practical design/debugging scenarios involving ${s3} for ${input.targetRole}.`,
      deliverable: `Architecture diagram or walkthrough of 1 real problem`,
    },
    {
      day: 6,
      title: 'Resume & Interview Storytelling',
      focusSkill: 'Interview Prep',
      task: `Update your Master Profile with verified projects and practice 3 mock answers with real metrics.`,
      deliverable: `Updated profile + 2 timed 90-second project pitches`,
    },
    {
      day: 7,
      title: 'Timed Assessment & Ship',
      focusSkill: 'DSA & Review',
      task: `Take a 60-minute timed coding/SQL drill and review weak spots from Days 1–5.`,
      deliverable: `Mark newly shipped skill as Learned in DriveRadar`,
    },
  ];

  return {
    mode: 'deterministic',
    headline: `7-Day Sprint to unlock more ${input.targetRole} matches (${s1}, ${s2}, ${s3})`,
    days,
  };
}

export function buildFallbackPortalAnswer(input: PortalAnswerRequest): PortalAnswerResult {
  const primary = input.projects[0];
  const secondary = input.projects[1];
  const stackStr = input.verifiedSkills.slice(0, 5).join(', ');
  const qLower = input.question.toLowerCase();

  let answer: string;
  const usedProjects: string[] = [];

  if (/\b(why|interest|join|excited|company|role)\b/.test(qLower)) {
    const projPart = primary
      ? `In ${primary.name} (${primary.stack.slice(0, 3).join(', ')}), I enjoyed solving practical engineering tradeoffs end-to-end.`
      : `I enjoy building practical engineering solutions end-to-end.`;
    answer = `${input.company}'s work stands out to me because it rewards builders who care about real user impact. ${projPart} I want to bring my hands-on foundation in ${stackStr || 'software engineering'} to the ${input.role} role and keep shipping reliably.`;
    if (primary) usedProjects.push(primary.name);
  } else if (/\b(bug|challenge|difficult|problem|conflict|debug|failure)\b/.test(qLower)) {
    const target = primary?.name ?? 'a recent project';
    const bullet = primary?.bullets[0] ?? 'breaking down the failure systematically through logs and isolating edge cases';
    answer = `While building ${target}, I ran into a tricky issue related to ${bullet}. I reproduced it consistently, isolated the root cause step-by-step instead of guessing, shipped a focused fix, and added checks so it wouldn't regress.`;
    if (primary) usedProjects.push(primary.name);
  } else {
    const projNames = [primary?.name, secondary?.name].filter(Boolean) as string[];
    usedProjects.push(...projNames);
    const projSummary = primary
      ? `For example, in ${primary.name} (${primary.stack.slice(0, 3).join(', ')}), I focused on ${primary.bullets[0] ?? 'delivering clean, maintainable code'}.`
      : '';
    answer = `For the ${input.role} role at ${input.company}, my strongest asset is hands-on execution across ${stackStr || 'modern engineering tools'}. ${projSummary} I learn quickly from feedback and focus on shipping working, tested solutions.`.trim();
  }

  return {
    mode: 'deterministic',
    answer,
    usedProjects,
  };
}

async function callGeminiJson(prompt: string, apiKey: string): Promise<unknown | null> {
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: 'minimal' },
          },
        }),
      }
    );
    clearTimeout(timeout);
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export async function generatePrepSprintWithAI(
  input: PrepSprintRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<PrepSprintResult> {
  const fallback = buildFallbackSprint(input);
  if (!apiKey?.trim()) return fallback;

  const prompt = [
    'You are a practical engineering mentor for Indian college students.',
    'Create a focused 7-DAY PREP SPRINT to close the candidate\'s highest-impact skill gaps.',
    'Return STRICT JSON ONLY with keys:',
    '{"headline":"...","days":[{"day":1,"title":"...","focusSkill":"...","task":"...","deliverable":"..."}]}',
    'Include EXACTLY 7 days (day 1 through day 7). Keep each task actionable in 60-90 minutes.',
    `TARGET_ROLE: ${input.targetRole}`,
    `TOP_MISSING_SKILLS: ${input.missingSkills.slice(0, 6).join(', ') || 'DSA, SQL, System Design'}`,
    `CURRENT_SKILLS: ${input.currentSkills.slice(0, 20).join(', ') || '(beginner)'}`,
  ].join('\n');

  const raw = await callGeminiJson(prompt, apiKey);
  const parsed = z
    .object({
      headline: z.string().min(5),
      days: z.array(SprintDaySchema).length(7),
    })
    .safeParse(raw);
  if (!parsed.success) return fallback;

  return {
    mode: 'gemini',
    ...parsed.data,
  };
}

export async function generatePortalAnswerWithAI(
  input: PortalAnswerRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<PortalAnswerResult> {
  const fallback = buildFallbackPortalAnswer(input);
  if (!apiKey?.trim()) return fallback;

  const projectText =
    input.projects.length > 0
      ? input.projects.map((p) => `- ${p.name} [${p.stack.join(', ')}]: ${p.bullets.join(' ')}`).join('\n')
      : '(no projects listed)';

  const prompt = [
    'You are a truthful job application writing assistant for Indian engineering students.',
    'Write a crisp, human-sounding answer (70-120 words) to the application form question below.',
    'STRICT RULES:',
    '1. NEVER invent skills, companies, experience, or fake metrics not present in VERIFIED_SKILLS or PROJECTS.',
    '2. Sound natural and direct (no robotic clichés like "passionate rockstar" or "I am writing to express").',
    '3. Return STRICT JSON ONLY: {"answer":"...","usedProjects":["..."]}',
    `COMPANY: ${input.company} | ROLE: ${input.role}`,
    `QUESTION: ${input.question}`,
    `CANDIDATE: ${input.candidateName || 'Candidate'}`,
    `VERIFIED_SKILLS: ${input.verifiedSkills.join(', ') || '(none)'}`,
    `PROJECTS:\n${projectText}`,
    `JD_SUMMARY: ${input.jdSummary.slice(0, 1200) || '(none)'}`,
  ].join('\n');

  const raw = await callGeminiJson(prompt, apiKey);
  const parsed = z
    .object({
      answer: z.string().min(15),
      usedProjects: z.array(z.string()).default([]),
    })
    .safeParse(raw);
  if (!parsed.success) return fallback;

  return {
    mode: 'gemini',
    ...parsed.data,
  };
}

import { z } from 'zod';

export const MockProjectSchema = z.object({
  name: z.string().min(1).max(120),
  stack: z.array(z.string()).max(20).default([]),
  bullets: z.array(z.string()).max(10).default([]),
});
export type MockProject = z.infer<typeof MockProjectSchema>;

export const MockQuestionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['architecture', 'debugging', 'core_jd', 'scale', 'behavioral']),
  question: z.string().min(10),
  whatTheyLookFor: z.string().min(5),
});
export type MockQuestion = z.infer<typeof MockQuestionSchema>;

export const MockQuestionsRequestSchema = z.object({
  action: z.literal('questions'),
  company: z.string().min(1).max(120),
  role: z.string().min(1).max(140),
  jdSnapshot: z.string().max(6000).default(''),
  resumeSummary: z.string().max(2000).default(''),
  projects: z.array(MockProjectSchema).max(5).default([]),
});
export type MockQuestionsRequest = z.infer<typeof MockQuestionsRequestSchema>;

export const MockQuestionsResultSchema = z.object({
  mode: z.enum(['gemini', 'deterministic']),
  questions: z.array(MockQuestionSchema).min(3).max(6),
});
export type MockQuestionsResult = z.infer<typeof MockQuestionsResultSchema>;

export const MockEvaluateRequestSchema = z.object({
  action: z.literal('evaluate'),
  company: z.string().min(1).max(120),
  role: z.string().min(1).max(140),
  question: z.string().min(5).max(800),
  whatTheyLookFor: z.string().max(500).default(''),
  answer: z.string().min(10, 'Write at least a short answer (10+ characters) before evaluating.').max(4000),
  jdSnapshot: z.string().max(4000).default(''),
  projects: z.array(MockProjectSchema).max(5).default([]),
});
export type MockEvaluateRequest = z.infer<typeof MockEvaluateRequestSchema>;

export const MockEvaluateResultSchema = z.object({
  mode: z.enum(['gemini', 'deterministic']),
  score: z.number().int().min(1).max(10),
  verdict: z.enum(['Strong', 'Good', 'Needs Depth']),
  strengths: z.array(z.string()).min(1).max(4),
  improvements: z.array(z.string()).min(1).max(4),
  sampleUpgrade: z.string().min(10),
});
export type MockEvaluateResult = z.infer<typeof MockEvaluateResultSchema>;

export const MockInterviewRequestSchema = z.discriminatedUnion('action', [
  MockQuestionsRequestSchema,
  MockEvaluateRequestSchema,
]);

export function buildFallbackQuestions(input: MockQuestionsRequest): MockQuestionsResult {
  const primary = input.projects[0];
  const secondary = input.projects[1];
  const primaryName = primary?.name ?? 'your primary project';
  const primaryStack = primary?.stack.slice(0, 3).join(', ') || 'your core tech stack';

  const questions: MockQuestion[] = [
    {
      id: 'q1',
      type: 'architecture',
      question: `Walk me through the architecture of ${primaryName} (${primaryStack}). What was the single biggest technical tradeoff you made and why?`,
      whatTheyLookFor: 'Clear component boundaries, data flow, why alternatives were rejected, and real constraints.',
    },
    {
      id: 'q2',
      type: 'debugging',
      question: `Tell me about the toughest bug or failure you hit while building ${secondary?.name ?? primaryName}. How did you isolate the root cause and prevent it from happening again?`,
      whatTheyLookFor: 'Structured debugging (logs/metrics/repro), root-cause thinking, and concrete fix.',
    },
    {
      id: 'q3',
      type: 'core_jd',
      question: `For the ${input.role} role at ${input.company}, which core computer science or framework concept from the JD would you apply first — and how would you verify correctness?`,
      whatTheyLookFor: 'JD alignment, practical fundamentals, edge cases, and testing strategy.',
    },
    {
      id: 'q4',
      type: 'scale',
      question: `If ${primaryName} suddenly jumped from 100 users to 50,000 concurrent users tomorrow, what would break first and how would you redesign it?`,
      whatTheyLookFor: 'Bottleneck identification (DB/network/memory), caching, indexing, queues, or graceful degradation.',
    },
    {
      id: 'q5',
      type: 'behavioral',
      question: `Why ${input.company} and why this ${input.role} role right now? Give one concrete example of how you ship fast without sacrificing quality.`,
      whatTheyLookFor: 'Specific company/role motivation, ownership mindset, and crisp STAR-style example.',
    },
  ];

  return { mode: 'deterministic', questions };
}

export function evaluateAnswerDeterministic(input: MockEvaluateRequest): MockEvaluateResult {
  const ans = input.answer.trim();
  const words = ans.split(/\s+/).filter(Boolean).length;
  const hasNumbers = /\d+\s*(%|ms|s|x|k|mb|gb|users|req|rps|rows|lines|days|hours)/i.test(ans);
  const hasTradeoff = /\b(tradeoff|trade-off|instead of|chosen over|bottleneck|latency|cache|index|scale|because|alternative|pros|cons)\b/i.test(ans);
  const hasStructure = /\b(first|then|finally|result|impact|measured|reduced|improved|fixed|root cause|issue|problem|solution)\b/i.test(ans);
  const mentionsProject = input.projects.some((p) =>
    ans.toLowerCase().includes(p.name.toLowerCase().split(/\s+/)[0] || '__never__')
  );

  let score = 4;
  if (words >= 30) score += 1;
  if (words >= 65) score += 1;
  if (hasNumbers) score += 1;
  if (hasTradeoff) score += 1;
  if (hasStructure) score += 1;
  if (mentionsProject) score += 1;
  score = Math.max(1, Math.min(10, score));

  const verdict: MockEvaluateResult['verdict'] =
    score >= 8 ? 'Strong' : score >= 6 ? 'Good' : 'Needs Depth';

  const strengths: string[] = [];
  if (words >= 30) strengths.push('Good length with enough context for a follow-up conversation.');
  if (hasStructure) strengths.push('Shows clear problem -> action -> outcome flow.');
  if (hasTradeoff) strengths.push('Explains technical reasoning and tradeoffs instead of just listing tools.');
  if (hasNumbers) strengths.push('Includes concrete measurable numbers/impact.');
  if (mentionsProject) strengths.push('Anchors the answer in your real submitted project.');
  if (strengths.length === 0) strengths.push('Clear initial attempt addressing the prompt directly.');

  const improvements: string[] = [];
  if (!hasNumbers) improvements.push('Add one real metric (latency, load time, error drop, or user count) to make your answer credible.');
  if (!hasTradeoff) improvements.push('State what alternative you rejected and why (interviewers test tradeoff judgment).');
  if (words < 40) improvements.push('Expand briefly with architecture flow and one edge case you handled.');
  if (!hasStructure) improvements.push('Structure as: Context -> Root Cause / Design Choice -> Outcome.');
  if (improvements.length === 0) improvements.push('Tighten wording to under 90 seconds spoken and prepare for a deeper follow-up on failure modes.');

  const projectRef = input.projects[0]?.name ?? 'my main project';
  const sampleUpgrade =
    `Start with the constraint in ${projectRef}, name the exact bottleneck or tradeoff (and the alternative you skipped), describe the concrete change you shipped, and close with the measured result or how you verified it works under edge cases.`;

  return {
    mode: 'deterministic',
    score,
    verdict,
    strengths: strengths.slice(0, 3),
    improvements: improvements.slice(0, 3),
    sampleUpgrade,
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

export async function generateMockQuestionsWithAI(
  input: MockQuestionsRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<MockQuestionsResult> {
  const fallback = buildFallbackQuestions(input);
  if (!apiKey?.trim()) return fallback;

  const projectText =
    input.projects.length > 0
      ? input.projects.map((p) => `- ${p.name} [${p.stack.join(', ')}]: ${p.bullets.join(' ')}`).join('\n')
      : '(no specific projects attached — ask solid engineering questions tied to the JD)';

  const prompt = [
    'You are a senior hiring bar-raiser interviewer at an Indian tech company.',
    'Generate EXACTLY 5 sharp, realistic interview questions tied directly to the candidate snapshot below.',
    'Return STRICT JSON ONLY with shape:',
    '{"questions":[{"id":"q1","type":"architecture"|"debugging"|"core_jd"|"scale"|"behavioral","question":"...","whatTheyLookFor":"..."}]}',
    'Include one question of each type (architecture, debugging, core_jd, scale, behavioral). Keep each question concise and specific to the company, role, JD, or listed projects.',
    `COMPANY: ${input.company}`,
    `ROLE: ${input.role}`,
    `SUBMITTED_SUMMARY: ${input.resumeSummary || '(none)'}`,
    `SUBMITTED_PROJECTS:\n${projectText}`,
    `JD_SNAPSHOT:\n${input.jdSnapshot.slice(0, 2500) || '(none)'}`,
  ].join('\n');

  const raw = await callGeminiJson(prompt, apiKey);
  const parsed = z.object({ questions: z.array(MockQuestionSchema).min(3).max(6) }).safeParse(raw);
  if (!parsed.success) return fallback;

  return {
    mode: 'gemini',
    questions: parsed.data.questions,
  };
}

export async function evaluateMockAnswerWithAI(
  input: MockEvaluateRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<MockEvaluateResult> {
  const fallback = evaluateAnswerDeterministic(input);
  if (!apiKey?.trim()) return fallback;

  const projectNames = input.projects.map((p) => `${p.name} (${p.stack.join(', ')})`).join('; ');
  const prompt = [
    'You are a candid, supportive senior software engineering interviewer.',
    'Evaluate the candidate answer below strictly and fairly.',
    'Return STRICT JSON ONLY with keys:',
    'score (integer 1-10), verdict ("Strong"|"Good"|"Needs Depth"),',
    'strengths (1-3 short bullets), improvements (1-3 concrete actionable bullets),',
    'sampleUpgrade (2-3 crisp sentences showing a stronger answer outline WITHOUT inventing fake metrics).',
    `COMPANY: ${input.company} | ROLE: ${input.role}`,
    `PROJECTS: ${projectNames || '(none)'}`,
    `QUESTION: ${input.question}`,
    `INTERVIEWER_CRITERIA: ${input.whatTheyLookFor || '(clarity, depth, tradeoffs)'}`,
    `CANDIDATE_ANSWER:\n${input.answer}`,
  ].join('\n');

  const raw = await callGeminiJson(prompt, apiKey);
  const parsed = z
    .object({
      score: z.number().int().min(1).max(10),
      verdict: z.enum(['Strong', 'Good', 'Needs Depth']),
      strengths: z.array(z.string()).min(1).max(4),
      improvements: z.array(z.string()).min(1).max(4),
      sampleUpgrade: z.string().min(10),
    })
    .safeParse(raw);
  if (!parsed.success) return fallback;

  return {
    mode: 'gemini',
    ...parsed.data,
  };
}

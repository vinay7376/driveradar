import { z } from 'zod';
import { buildTailoredOutput, normalizeSkill } from './matcher';
import type { JobOpportunity, MasterProfile } from './types';

export const AiTailorResultSchema = z.object({
  mode: z.enum(['gemini', 'deterministic']),
  summary: z.string().min(10),
  coldEmailSubject: z.string().min(3),
  coldEmailBody: z.string().min(20),
  blockedUnverifiedMentions: z.array(z.string()),
});
export type AiTailorResult = z.infer<typeof AiTailorResultSchema>;

/**
 * Post-generation truthfulness guardrail.
 * Scans AI-generated text for any known technical skill that appears in the JD
 * but is NOT present in the user's verified MasterProfile.
 */
export function detectUnverifiedSkillMentions(
  generatedText: string,
  job: Pick<JobOpportunity, 'skills'>,
  profile: Pick<MasterProfile, 'skills'>
): string[] {
  const verifiedLower = new Set(profile.skills.map(normalizeSkill));
  const flagged: string[] = [];

  for (const skill of job.skills) {
    const norm = normalizeSkill(skill);
    if (verifiedLower.has(norm)) continue;
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zA-Z0-9+#])${escaped}([^a-zA-Z0-9+#]|$)`, 'i');
    if (regex.test(generatedText)) {
      flagged.push(skill);
    }
  }

  return Array.from(new Set(flagged));
}

export function sanitizeUnverifiedClaims(
  text: string,
  blockedSkills: string[]
): string {
  let cleaned = text;
  for (const skill of blockedSkills) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:\\s*,\\s*|\\s+)?(?:and\\s+)?(?<![a-zA-Z0-9+#])${escaped}(?![a-zA-Z0-9+#])`, 'gi');
    cleaned = cleaned.replace(regex, '');
  }
  return cleaned
    .replace(/\s+,\s+/g, ', ')
    .replace(/,\s*,+/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,])/g, '$1')
    .replace(/^[,\s]+/, '')
    .trim();
}

const GeminiJsonSchema = z.object({
  summary: z.string().min(10),
  coldEmailSubject: z.string().min(3),
  coldEmailBody: z.string().min(20),
});

/**
 * Generates JD-aligned resume summary & founder outreach email.
 * Uses Gemini API when GEMINI_API_KEY is configured, otherwise runs the
 * deterministic truthful engine cleanly with zero external dependency.
 */
export async function generateTailoredPitch(
  job: JobOpportunity,
  profile: MasterProfile,
  selectedProjectIds: string[],
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<AiTailorResult> {
  const baseline = buildTailoredOutput(job, profile, selectedProjectIds);

  if (!apiKey || apiKey.trim().length === 0) {
    return {
      mode: 'deterministic',
      summary: baseline.summary,
      coldEmailSubject: baseline.coldEmailSubject,
      coldEmailBody: baseline.coldEmailBody,
      blockedUnverifiedMentions: [],
    };
  }

  const prompt = [
    'You are a strict, truthful career writing assistant for Indian engineering students.',
    'RULES:',
    '1. NEVER mention any skill, tool, or framework that is not explicitly inside VERIFIED_SKILLS or SELECTED_PROJECTS.',
    '2. Keep summary to 2 crisp ATS-friendly sentences.',
    '3. Keep coldEmailBody under 120 words, direct and respectful.',
    '4. Return STRICT JSON with keys: summary, coldEmailSubject, coldEmailBody.',
    `JOB: ${job.company} | ${job.role} | Required: ${job.skills.join(', ')}`,
    `CANDIDATE: ${profile.name} | Batch ${profile.batch} | ${profile.college}`,
    `VERIFIED_SKILLS: ${profile.skills.join(', ')}`,
    `SELECTED_PROJECTS: ${baseline.selectedProjects.map((p) => `${p.name} (${p.stack.join(', ')}): ${p.bullets.join(' ')}`).join(' || ')}`,
  ].join('\n');

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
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
            thinkingConfig: {
              thinkingLevel: 'minimal',
            },
          },
        }),
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status} (model=${model})`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty Gemini response');

    const cleanedJson = rawText
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    const parsed = GeminiJsonSchema.parse(JSON.parse(cleanedJson));
    const combined = `${parsed.summary}\n${parsed.coldEmailSubject}\n${parsed.coldEmailBody}`;
    const blocked = detectUnverifiedSkillMentions(combined, job, profile);

    return {
      mode: 'gemini',
      summary: sanitizeUnverifiedClaims(parsed.summary, blocked),
      coldEmailSubject: sanitizeUnverifiedClaims(parsed.coldEmailSubject, blocked),
      coldEmailBody: sanitizeUnverifiedClaims(parsed.coldEmailBody, blocked),
      blockedUnverifiedMentions: blocked,
    };
  } catch (err) {
    // Log error class/status only (never the API key or request URL).
    const reason = err instanceof Error ? err.message : 'Unknown error';
    console.warn('[ai-provider] Gemini fallback to deterministic:', reason);
    // Fail safe to deterministic truthful engine so user flow never breaks.
    return {
      mode: 'deterministic',
      summary: baseline.summary,
      coldEmailSubject: baseline.coldEmailSubject,
      coldEmailBody: baseline.coldEmailBody,
      blockedUnverifiedMentions: [],
    };
  }
}

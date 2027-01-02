const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const;

export function getCandidateGeminiModels(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  const list = configured ? [configured, ...DEFAULT_MODELS] : [...DEFAULT_MODELS];
  return Array.from(new Set(list));
}

export interface GeminiJsonCallResult {
  data: unknown | null;
  modelUsed: string | null;
  error: string | null;
}

/**
 * Calls the Gemini Developer API generateContent endpoint with structured JSON output.
 * Tries GEMINI_MODEL (if set) first, then active GA fast models (gemini-3.5-flash-lite -> gemini-3.6-flash).
 * Never logs API keys or request URLs.
 */
export async function callGeminiJson(
  prompt: string,
  apiKey: string | undefined = process.env.GEMINI_API_KEY,
  timeoutMs = 15000
): Promise<GeminiJsonCallResult> {
  const key = apiKey?.trim();
  if (!key) {
    return { data: null, modelUsed: null, error: 'GEMINI_API_KEY not configured' };
  }

  const models = getCandidateGeminiModels();
  let lastError = 'Unknown Gemini error';

  for (const model of models) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      clearTimeout(timeout);

      if (!res.ok) {
        lastError = `Gemini HTTP ${res.status} (model=${model})`;
        // Retry next fallback model on 404 (deprecated/unknown model) or 429/503 transient issues
        if (res.status === 404 || res.status === 429 || res.status >= 500) {
          continue;
        }
        return { data: null, modelUsed: null, error: lastError };
      }

      const payload = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      if (!rawText) {
        lastError = `Empty Gemini response (model=${model})`;
        continue;
      }

      const cleaned = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();

      return { data: JSON.parse(cleaned), modelUsed: model, error: null };
    } catch (err) {
      clearTimeout(timeout);
      lastError = `${err instanceof Error ? err.message : 'Network error'} (model=${model})`;
    }
  }

  console.warn('[gemini-client] All models failed, falling back:', lastError);
  return { data: null, modelUsed: null, error: lastError };
}

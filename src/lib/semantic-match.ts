import { z } from 'zod';

export const EMBEDDING_MODEL = 'gemini-embedding-001';
export const EMBEDDING_DIMENSIONS = 768;

export const SemanticMatchRequestSchema = z.object({
  profileText: z.string().min(3, 'Add a few skills or a project in Master Profile first.').max(2500),
  jobs: z
    .array(
      z.object({
        id: z.string().min(1).max(160),
        text: z.string().min(3).max(800),
      })
    )
    .min(1)
    .max(40),
});
export type SemanticMatchRequest = z.infer<typeof SemanticMatchRequestSchema>;

export interface SemanticMatchResult {
  mode: 'gemini-embedding-001' | 'semantic-clusters';
  model: string | null;
  scores: Record<string, number>;
}

/**
 * L2-normalizes a vector so cosine similarity equals dot product.
 * Required by gemini-embedding-001 when requesting outputDimensionality < 3072.
 */
export function l2Normalize(vec: number[]): number[] {
  let normSq = 0;
  for (let i = 0; i < vec.length; i += 1) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) return vec.slice();
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

/**
 * Maps raw gemini-embedding-001 SEMANTIC_SIMILARITY cosine (tech JDs cluster ~0.76–0.86)
 * to a readable, well-separated 0–100% match score.
 */
export function cosineToPercent(cosine: number): number {
  const low = 0.76;
  const high = 0.86;
  const normalized = (cosine - low) / (high - low);
  return Math.max(0, Math.min(100, Math.round(normalized * 100)));
}

const SEMANTIC_CLUSTERS: string[][] = [
  ['react', 'nextjs', 'next.js', 'frontend', 'ui', 'tailwind', 'css', 'html', 'redux', 'vite', 'vue', 'angular'],
  ['typescript', 'javascript', 'node', 'nodejs', 'node.js', 'express', 'nestjs', 'bun', 'deno'],
  ['python', 'django', 'flask', 'fastapi', 'ml', 'machine learning', 'ai', 'pytorch', 'tensorflow', 'llm', 'data science'],
  ['sql', 'postgres', 'postgresql', 'mysql', 'database', 'prisma', 'drizzle', 'relational', 'indexing', 'supabase'],
  ['mongodb', 'nosql', 'redis', 'cache', 'caching', 'dynamodb', 'cassandra'],
  ['docker', 'kubernetes', 'k8s', 'aws', 'gcp', 'azure', 'cloud', 'devops', 'ci/cd', 'terraform', 'linux'],
  ['java', 'spring', 'spring boot', 'kotlin', 'microservices', 'jvm'],
  ['go', 'golang', 'rust', 'c++', 'cpp', 'systems', 'distributed', 'backend', 'grpc', 'rest api', 'api'],
  ['git', 'github', 'testing', 'jest', 'vitest', 'playwright', 'cypress'],
  ['android', 'ios', 'swift', 'react native', 'flutter', 'mobile'],
];

function extractClusters(text: string): Set<number> {
  const lower = text.toLowerCase();
  const matched = new Set<number>();
  for (let i = 0; i < SEMANTIC_CLUSTERS.length; i += 1) {
    if (SEMANTIC_CLUSTERS[i].some((kw) => lower.includes(kw))) {
      matched.add(i);
    }
  }
  return matched;
}

export function computeClusterSimilarity(profileText: string, jobText: string): number {
  const pClusters = extractClusters(profileText);
  const jClusters = extractClusters(jobText);
  if (pClusters.size === 0 || jClusters.size === 0) return 0;
  let shared = 0;
  for (const c of jClusters) {
    if (pClusters.has(c)) shared += 1;
  }
  return Math.round((shared / jClusters.size) * 100);
}

// Bounded in-memory cache for warm serverless reuse (keyed by model:dim:text)
const embeddingCache = new Map<string, number[]>();
const MAX_CACHE_ENTRIES = 600;

function getCacheKey(text: string): string {
  return `${EMBEDDING_MODEL}:${EMBEDDING_DIMENSIONS}:${text.slice(0, 600)}`;
}

function storeCache(key: string, vec: number[]) {
  if (embeddingCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = embeddingCache.keys().next().value;
    if (oldest) embeddingCache.delete(oldest);
  }
  embeddingCache.set(key, vec);
}

/**
 * Calls Gemini gemini-embedding-001 batchEmbedContents API with SEMANTIC_SIMILARITY taskType.
 * Returns normalized 768-dim vectors in the exact input order, or null on error.
 */
async function fetchGeminiEmbeddingsBatch(
  texts: string[],
  apiKey: string
): Promise<number[][] | null> {
  if (texts.length === 0) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDING_MODEL}:batchEmbedContents?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          requests: texts.map((text) => ({
            model: `models/${EMBEDDING_MODEL}`,
            taskType: 'SEMANTIC_SIMILARITY',
            outputDimensionality: EMBEDDING_DIMENSIONS,
            content: { parts: [{ text }] },
          })),
        }),
      }
    );
    clearTimeout(timeout);
    if (!res.ok) {
      console.warn(`[semantic-match] Embedding API HTTP ${res.status}`);
      return null;
    }

    const payload = (await res.json()) as {
      embeddings?: Array<{ values?: number[] }>;
    };
    const rawList = payload.embeddings;
    if (!Array.isArray(rawList) || rawList.length !== texts.length) {
      console.warn('[semantic-match] Unexpected embedding response shape');
      return null;
    }

    return rawList.map((item) => l2Normalize(item.values ?? []));
  } catch (err) {
    clearTimeout(timeout);
    console.warn(
      '[semantic-match] Embedding API fallback:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return null;
  }
}

export async function computeSemanticMatches(
  input: SemanticMatchRequest,
  apiKey: string | undefined = process.env.GEMINI_API_KEY
): Promise<SemanticMatchResult> {
  const fallbackScores: Record<string, number> = {};
  for (const job of input.jobs) {
    fallbackScores[job.id] = computeClusterSimilarity(input.profileText, job.text);
  }

  const key = apiKey?.trim();
  if (!key) {
    return { mode: 'semantic-clusters', model: null, scores: fallbackScores };
  }

  // Gather texts missing from in-memory cache
  const allTexts = [input.profileText, ...input.jobs.map((j) => j.text)];
  const missingTexts: string[] = [];
  const missingSeen = new Set<string>();

  for (const text of allTexts) {
    const cacheKey = getCacheKey(text);
    if (!embeddingCache.has(cacheKey) && !missingSeen.has(cacheKey)) {
      missingSeen.add(cacheKey);
      missingTexts.push(text);
    }
  }

  if (missingTexts.length > 0) {
    const fetched = await fetchGeminiEmbeddingsBatch(missingTexts, key);
    if (!fetched) {
      return { mode: 'semantic-clusters', model: null, scores: fallbackScores };
    }
    for (let i = 0; i < missingTexts.length; i += 1) {
      storeCache(getCacheKey(missingTexts[i]), fetched[i]);
    }
  }

  const profileVec = embeddingCache.get(getCacheKey(input.profileText));
  if (!profileVec || profileVec.length === 0) {
    return { mode: 'semantic-clusters', model: null, scores: fallbackScores };
  }

  const scores: Record<string, number> = {};
  for (const job of input.jobs) {
    const jobVec = embeddingCache.get(getCacheKey(job.text));
    if (!jobVec || jobVec.length === 0) {
      scores[job.id] = fallbackScores[job.id];
    } else {
      scores[job.id] = cosineToPercent(cosineSimilarity(profileVec, jobVec));
    }
  }

  return {
    mode: 'gemini-embedding-001',
    model: EMBEDDING_MODEL,
    scores,
  };
}

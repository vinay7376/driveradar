import { afterEach, describe, expect, it } from 'vitest';
import { callGeminiJson, getCandidateGeminiModels } from '@/lib/gemini-client';

const originalModel = process.env.GEMINI_MODEL;

afterEach(() => {
  if (originalModel === undefined) delete process.env.GEMINI_MODEL;
  else process.env.GEMINI_MODEL = originalModel;
});

describe('gemini-client shared helper', () => {
  it('uses active GA fast models by default without deprecated gemini-helium', () => {
    delete process.env.GEMINI_MODEL;
    const models = getCandidateGeminiModels();
    expect(models).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash']);
    expect(models).not.toContain('gemini-helium');
  });

  it('prepends custom GEMINI_MODEL ahead of defaults and deduplicates', () => {
    process.env.GEMINI_MODEL = 'gemini-3.8-flash';
    const models = getCandidateGeminiModels();
    expect(models[0]).toBe('gemini-3.8-flash');
    expect(models).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  });

  it('returns structured error cleanly when API key is missing', async () => {
    const res = await callGeminiJson('Say hi', '');
    expect(res.data).toBeNull();
    expect(res.modelUsed).toBeNull();
    expect(res.error).toMatch(/not configured/i);
  });
});

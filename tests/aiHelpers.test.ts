// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  type AiClientLike,
  callGeminiWithRetry,
  extractAndParseJson,
  formatGeminiError,
  getAiClient,
  isRetryableGeminiError,
  normalizeServerRecommendation,
  sanitizeArray,
  sanitizeAssessmentPayload,
  sanitizeHttpUrl,
  sanitizeStateSummary,
  sanitizeText,
} from '../server/aiHelpers.ts';

const noSleep = async () => {};

describe('server/aiHelpers', () => {
  it('getAiClient rejects missing or placeholder API keys', () => {
    expect(getAiClient('')).toBeNull();
    expect(getAiClient('   ')).toBeNull();
    expect(getAiClient('MY_GEMINI_API_KEY')).toBeNull();
  });

  it('sanitizeText strips control characters, trims, truncates, and handles non-strings', () => {
    expect(sanitizeText('  hello world  ', 5)).toBe('hello');
    expect(sanitizeText('abc\u0000\u0007def\x7F', 20)).toBe('abcdef');
    expect(sanitizeText(12345)).toBe('');
    expect(sanitizeArray(['  React  ', '', 42, 'TypeScript'], 2, 4)).toEqual(['Reac', 'Type']);
    expect(sanitizeArray(['React', 'TypeScript', 'Node'], 1, 10)).toEqual(['React']);
  });

  it('sanitizeHttpUrl accepts https/http and blocks unsafe protocols', () => {
    expect(sanitizeHttpUrl('https://nptel.ac.in/courses')).toBe('https://nptel.ac.in/courses');
    expect(sanitizeHttpUrl('http://example.com')).toBe('http://example.com/');
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeHttpUrl('data:text/html,<script>')).toBe('');
    expect(sanitizeHttpUrl('vbscript:msgbox(1)')).toBe('');
  });

  it('sanitizeAssessmentPayload and sanitizeStateSummary strictly allowlist and clamp bounds', () => {
    const assessment = sanitizeAssessmentPayload({
      displayName: '  Aarav\u0000  ',
      hoursPerWeek: 999,
      subjects: Array.from({ length: 20 }, (_, i) => `Subj ${i}`),
    });
    expect(assessment.displayName).toBe('Aarav');
    expect(assessment.hoursPerWeek).toBe(60);
    expect(assessment.subjects).toHaveLength(12);

    const polluted = JSON.parse(
      '{"displayName":"Ananya","hoursPerWeek":1,"roadmapCompleted":-5,"roadmapTotal":999,"trackedOpportunitiesCount":500,"currentSkills":["Python"],"__proto__":{"polluted":true},"unexpectedSecret":"drop"}'
    ) as Record<string, unknown>;
    const summary = sanitizeStateSummary(polluted);
    expect(summary.displayName).toBe('Ananya');
    expect(summary.hoursPerWeek).toBe(2);
    expect(summary.roadmapCompleted).toBe(0);
    expect(summary.roadmapTotal).toBe(50);
    expect(summary.trackedOpportunitiesCount).toBe(100);
    expect('unexpectedSecret' in summary).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('extractAndParseJson parses raw JSON, markdown fences, and surrounded commentary', () => {
    const plain = extractAndParseJson<{ ok: boolean }>('{"ok": true}', 'test');
    expect(plain.ok).toBe(true);

    const fenced = extractAndParseJson<{ count: number }>(
      '```json\n{"count": 5}\n```',
      'test'
    );
    expect(fenced.count).toBe(5);

    const surrounded = extractAndParseJson<{ items: string[] }>(
      'Here is your JSON:\n```\n{"items": ["a", "b"]}\n```\nHope this helps!',
      'test'
    );
    expect(surrounded.items).toEqual(['a', 'b']);
  });

  it('extractAndParseJson rejects empty text, arrays, primitives, and malformed JSON', () => {
    expect(() => extractAndParseJson('', 'ep')).toThrow(/EMPTY_AI_RESPONSE/);
    expect(() => extractAndParseJson('   ', 'ep')).toThrow(/EMPTY_AI_RESPONSE/);
    expect(() => extractAndParseJson('["not-an-object"]', 'ep')).toThrow(/MALFORMED_JSON/);
    expect(() => extractAndParseJson('{bad json', 'ep')).toThrow(/MALFORMED_JSON/);
  });

  it('formatGeminiError never returns proxy-intercepted HTTP codes (403, 502, 503, 504)', () => {
    const forbiddenStatuses = new Set([403, 502, 503, 504]);
    const samples = [
      new Error('PERMISSION_DENIED 403 API_KEY_INVALID'),
      new Error('RESOURCE_EXHAUSTED 429 quota exceeded'),
      new Error('503 UNAVAILABLE model high demand'),
      new Error('404 NOT_FOUND'),
      new Error('MALFORMED_JSON bad payload'),
      new Error('EMPTY_AI_RESPONSE'),
      new Error('ETIMEDOUT fetch failed'),
      new Error('Unexpected crash'),
    ];

    for (const err of samples) {
      const mapped = formatGeminiError(err);
      expect(forbiddenStatuses.has(mapped.status)).toBe(false);
      expect(mapped.error.length).toBeGreaterThan(0);
      expect(mapped.code.length).toBeGreaterThan(0);
    }

    expect(formatGeminiError(new Error('503 UNAVAILABLE')).upstreamStatus).toBe(503);
    expect(formatGeminiError(new Error('403 API_KEY_INVALID')).status).toBe(401);
    expect(formatGeminiError(new Error('429 RESOURCE_EXHAUSTED')).status).toBe(429);
  });

  it('isRetryableGeminiError distinguishes transient errors from permanent auth errors', () => {
    expect(isRetryableGeminiError(new Error('503 UNAVAILABLE'))).toBe(true);
    expect(isRetryableGeminiError(new Error('429 RESOURCE_EXHAUSTED'))).toBe(true);
    expect(isRetryableGeminiError(new Error('ETIMEDOUT'))).toBe(true);
    expect(isRetryableGeminiError(new Error('403 API_KEY_INVALID'))).toBe(false);
  });

  it('callGeminiWithRetry retries transient 503 and fails over to gemini-3.1-flash-lite', async () => {
    const attemptedModels: string[] = [];
    const mockAi: AiClientLike = {
      models: {
        generateContent: async (params) => {
          attemptedModels.push(String(params.model));
          if (attemptedModels.length <= 2) {
            throw new Error('503 UNAVAILABLE: high demand');
          }
          return { text: '{"recommendations": []}' };
        },
      },
    };

    const result = await callGeminiWithRetry(
      mockAi,
      { contents: 'test' },
      '/api/ai/discover',
      noSleep
    );

    expect(attemptedModels).toEqual([
      'gemini-4-hydrogen',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
    ]);
    expect(result.modelUsed).toBe('gemini-3.1-flash-lite');
  });

  it('callGeminiWithRetry stops immediately on 403 auth errors without retrying', async () => {
    let calls = 0;
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => {
          calls += 1;
          throw new Error('403 PERMISSION_DENIED API_KEY_INVALID');
        },
      },
    };

    await expect(
      callGeminiWithRetry(mockAi, { contents: 'test' }, '/api/ai/discover', noSleep)
    ).rejects.toThrow(/PERMISSION_DENIED/);
    expect(calls).toBe(1);
  });

  it('normalizeServerRecommendation clamps confidence scores and fills defaults', () => {
    const rec = normalizeServerRecommendation(
      {
        title: 'AI Security Engineer',
        category: 'Cybersecurity',
        confidenceScore: 10,
        degreeComparisons: [{ option: 'B.Tech CSE' }],
      },
      0
    );

    expect(rec.title).toBe('AI Security Engineer');
    expect(rec.category).toBe('Cybersecurity');
    expect(rec.confidenceScore).toBe(45);
    expect(rec.isFallback).toBe(false);
    expect(rec.skillsRequired.length).toBeGreaterThan(0);
    expect(rec.degreeComparisons[0].option).toBe('B.Tech CSE');
  });
});

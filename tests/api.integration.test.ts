// @vitest-environment node
import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApiApp, type ServerAppDependencies } from '../server/app.ts';
import type { AiClientLike } from '../server/aiHelpers.ts';

async function withServer(
  deps: ServerAppDependencies,
  run: (baseUrl: string) => Promise<void>
) {
  const app = createApiApp({
    sleep: async () => {},
    rateLimit: false,
    ...deps,
  });

  const server = await new Promise<http.Server>((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to resolve ephemeral test port');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

describe('Express API Integration, Security & Load', () => {
  it('GET /api/health reports AI status and enforces HTTP security headers', async () => {
    await withServer({ getAiClient: () => null }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/health`);
      expect(res.status).toBe(200);
      expect(res.headers.get('x-powered-by')).toBeNull();
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(res.headers.get('x-dns-prefetch-control')).toBe('off');
      expect(res.headers.get('cache-control')).toContain('no-store');
      expect(res.headers.get('content-security-policy')).toContain("object-src 'none'");
      expect(await res.json()).toEqual({ ok: true, aiConfigured: false });
    });
  });

  it('rejects disallowed cross-origin API requests with 401 CORS_ORIGIN_DENIED and allows whitelisted preflight', async () => {
    await withServer(
      { getAiClient: () => null, allowedOrigins: ['https://trusted.example'] },
      async (baseUrl) => {
        const denied = await fetch(`${baseUrl}/api/health`, {
          headers: { Origin: 'https://evil-attacker.example' },
        });
        expect(denied.status).toBe(401);
        const deniedJson = (await denied.json()) as { code: string };
        expect(deniedJson.code).toBe('CORS_ORIGIN_DENIED');

        const allowedPreflight = await fetch(`${baseUrl}/api/ai/discover`, {
          method: 'OPTIONS',
          headers: { Origin: 'https://trusted.example' },
        });
        expect(allowedPreflight.status).toBe(204);
        expect(allowedPreflight.headers.get('access-control-allow-origin')).toBe(
          'https://trusted.example'
        );
      }
    );
  });

  it('returns 400 INVALID_JSON on malformed JSON body and 413 PAYLOAD_TOO_LARGE above 256kb', async () => {
    const mockAi: AiClientLike = { models: { generateContent: async () => ({ text: '{}' }) } };
    await withServer({ getAiClient: () => mockAi }, async (baseUrl) => {
      const badJsonRes = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{not-valid-json',
      });
      expect(badJsonRes.status).toBe(400);
      expect(badJsonRes.headers.get('content-type')).toContain('application/json');
      const badJsonBody = (await badJsonRes.json()) as { code: string };
      expect(badJsonBody.code).toBe('INVALID_JSON');

      const hugeBody = JSON.stringify({ assessment: { ambitions: 'a'.repeat(280_000) } });
      const largeRes = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: hugeBody,
      });
      expect(largeRes.status).toBe(413);
      const largeJson = (await largeRes.json()) as { code: string };
      expect(largeJson.code).toBe('PAYLOAD_TOO_LARGE');
    });
  });

  it('enforces per-IP sliding-window rate limiting on /api/ai/* with 429 and Retry-After', async () => {
    let clock = 1_000_000;
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            todayActions: [
              {
                id: 't1',
                priority: 1,
                title: 'Solve 2 problems',
                module: 'Learning',
                estimatedTime: '25 mins',
                whyItMatters: 'Builds fluency',
                completed: false,
              },
            ],
          }),
        }),
      },
    };

    await withServer(
      {
        getAiClient: () => mockAi,
        rateLimit: { windowMs: 10_000, maxRequests: 2, now: () => clock },
      },
      async (baseUrl) => {
        const hit = () =>
          fetch(`${baseUrl}/api/ai/today-actions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stateSummary: { targetGoal: 'CSE' } }),
          });

        const r1 = await hit();
        expect(r1.status).toBe(200);
        expect(r1.headers.get('x-ratelimit-remaining')).toBe('1');

        const r2 = await hit();
        expect(r2.status).toBe(200);
        expect(r2.headers.get('x-ratelimit-remaining')).toBe('0');

        const r3 = await hit();
        expect(r3.status).toBe(429);
        expect(Number(r3.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
        const body3 = (await r3.json()) as { code: string };
        expect(body3.code).toBe('RATE_LIMITED');

        clock += 11_000;
        const r4 = await hit();
        expect(r4.status).toBe(200);
      }
    );
  });

  it('POST /api/ai/discover validates input, handles missing key, empty recs, upstream 503, and valid response', async () => {
    await withServer({ getAiClient: () => null }, async (baseUrl) => {
      const missingRes = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment: { educationLevel: 'Class 10' } }),
      });
      expect(missingRes.status).toBe(500);
      expect(((await missingRes.json()) as { code: string }).code).toBe('MISSING_API_KEY');
    });

    const mockInvalid: AiClientLike = {
      models: { generateContent: async () => ({ text: '{"recommendations": []}' }) },
    };
    await withServer({ getAiClient: () => mockInvalid }, async (baseUrl) => {
      const invalidAssessment = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment: null }),
      });
      expect(invalidAssessment.status).toBe(400);
      expect(((await invalidAssessment.json()) as { code: string }).code).toBe('INVALID_INPUT');

      const emptyRecs = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment: { educationLevel: 'Class 10' } }),
      });
      expect(emptyRecs.status).toBe(500);
      expect(((await emptyRecs.json()) as { code: string }).code).toBe('EMPTY_RECOMMENDATIONS');
    });

    const mock503: AiClientLike = {
      models: {
        generateContent: async () => {
          throw new Error('503 UNAVAILABLE');
        },
      },
    };
    await withServer({ getAiClient: () => mock503 }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessment: { educationLevel: 'Class 10' } }),
      });
      expect(res.status).toBe(500);
      const data = (await res.json()) as { code: string; upstreamStatus: number };
      expect(data.code).toBe('MODEL_UNAVAILABLE');
      expect(data.upstreamStatus).toBe(503);
    });

    const mockFenced: AiClientLike = {
      models: {
        generateContent: async () => ({
          text: `\`\`\`json
{
  "recommendations": [
    {
      "id": "rec-1",
      "title": "Applied AI Engineer",
      "description": "Build ML systems.",
      "category": "AI & Data",
      "confidenceScore": 92,
      "whyItFits": "Strong math and Python.",
      "indianPathway": "Class 12 PCM -> B.Tech CSE",
      "skillsRequired": ["Python", "Linear Algebra"],
      "softSkillsRequired": ["Communication"],
      "beginnerRoadmap": ["Learn Python", "Build ML project"],
      "recommendedProjects": ["Doubt Solver"],
      "learningTimeline": "8 months",
      "opportunitiesOutlook": "Growing across India",
      "isEmerging": true,
      "starterRoles": ["ML Intern"],
      "alternativePathways": ["IITM BS"],
      "degreeComparisons": []
    }
  ]
}
\`\`\``,
        }),
      },
    };
    await withServer({ getAiClient: () => mockFenced }, async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/ai/discover`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assessment: {
            displayName: 'Aarav',
            educationLevel: 'Class 12 / Intermediate',
            subjects: ['Maths', 'Computer Science'],
          },
        }),
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        source: string;
        modelUsed: string;
        recommendations: Array<{ title: string; isFallback: boolean }>;
      };
      expect(data.source).toBe('gemini');
      expect(data.modelUsed).toBe('gemini-4-hydrogen');
      expect(data.recommendations[0].title).toBe('Applied AI Engineer');
      expect(data.recommendations[0].isFallback).toBe(false);
    });
  });

  it('POST /api/ai/roadmap validates targetGoal and handles empty or valid milestones', async () => {
    let returnEmpty = true;
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => ({
          text: returnEmpty
            ? '{"milestones": []}'
            : JSON.stringify({
                milestones: [
                  {
                    id: 'rm-1',
                    phase: 'Immediate (0–3 Months)',
                    milestoneType: 'Skills & Course',
                    title: 'Master Python Basics',
                    timeline: 'Weeks 1–4',
                    description: 'Build fluency',
                    prerequisites: ['Laptop'],
                    deliverables: ['3 CLI scripts'],
                    status: 'in_progress',
                  },
                ],
              }),
        }),
      },
    };

    await withServer({ getAiClient: () => mockAi }, async (baseUrl) => {
      const missingGoal = await fetch(`${baseUrl}/api/ai/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetGoal: '   ' }),
      });
      expect(missingGoal.status).toBe(400);

      const emptyRes = await fetch(`${baseUrl}/api/ai/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetGoal: 'Backend Engineering' }),
      });
      expect(emptyRes.status).toBe(500);
      expect(((await emptyRes.json()) as { code: string }).code).toBe('INVALID_AI_RESPONSE');

      returnEmpty = false;
      const validRes = await fetch(`${baseUrl}/api/ai/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetGoal: 'Backend Engineering' }),
      });
      expect(validRes.status).toBe(200);
      const body = (await validRes.json()) as { milestones: Array<{ title: string }> };
      expect(body.milestones[0].title).toBe('Master Python Basics');
    });
  });

  it('POST /api/ai/learning-plan sanitizes unsafe URLs and /api/ai/projects returns structured projects', async () => {
    const mockAi: AiClientLike = {
      models: {
        generateContent: async (params) => {
          const textPrompt = String(params.contents);
          if (textPrompt.includes('progressive hands-on projects')) {
            return {
              text: JSON.stringify({
                projects: [
                  {
                    id: 'p1',
                    title: 'Campus Study Tracker',
                    level: 'Beginner',
                    estimatedWeeks: 3,
                    problemStatement: 'Students lose track of weekly goals.',
                    summary: 'CLI + JSON tracker.',
                    whyThisProject: 'Practices file I/O',
                    techStack: ['Python'],
                    learningObjectives: ['I/O'],
                    steps: [{ id: 's1', title: 'Setup repo', done: false }],
                    expectedOutcome: 'Working CLI tool',
                    portfolioTip: 'Record demo GIF',
                    githubGuidance: ['Write README'],
                    status: 'not_started',
                  },
                ],
              }),
            };
          }
          return {
            text: JSON.stringify({
              skillGaps: [],
              skillLevels: { beginner: [], intermediate: [], advanced: [] },
              resources: [
                {
                  id: 'r1',
                  title: 'Unsafe Link',
                  provider: 'Test',
                  type: 'Course',
                  cost: 'Free',
                  url: 'javascript:alert(1)',
                  duration: '2h',
                  skillTag: 'Python',
                },
                {
                  id: 'r2',
                  title: 'Safe Link',
                  provider: 'NPTEL',
                  type: 'Course',
                  cost: 'Free',
                  url: 'https://nptel.ac.in/course',
                  duration: '4h',
                  skillTag: 'Python',
                },
              ],
              weeklySchedule: [],
              dailyTasks: [],
              quiz: { topic: 'Python', questions: [] },
              codingChallenge: {
                title: 'Test',
                language: 'Python',
                prompt: 'Test',
                starterCode: 'pass',
                hint: 'hint',
                solutionOutline: 'outline',
                completed: false,
              },
              practicalExercise: {
                title: 'Lab',
                objective: 'Obj',
                steps: [],
                completed: false,
              },
            }),
          };
        },
      },
    };

    await withServer({ getAiClient: () => mockAi }, async (baseUrl) => {
      const lpRes = await fetch(`${baseUrl}/api/ai/learning-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetGoal: 'Software Engineering' }),
      });
      expect(lpRes.status).toBe(200);
      const lpData = (await lpRes.json()) as { resources: Array<{ id: string; url: string }> };
      expect(lpData.resources[0].url).toBe('https://nptel.ac.in');
      expect(lpData.resources[1].url).toBe('https://nptel.ac.in/course');

      const projRes = await fetch(`${baseUrl}/api/ai/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetGoal: 'Software Engineering' }),
      });
      expect(projRes.status).toBe(200);
      const projData = (await projRes.json()) as { projects: Array<{ title: string }> };
      expect(projData.projects[0].title).toBe('Campus Study Tracker');
    });
  });

  it('POST /api/ai/agent-plan and /api/ai/agent-chat validate prompts, sanitize context, and reject empty AI responses', async () => {
    let seenPrompt = '';
    const mockAi: AiClientLike = {
      models: {
        generateContent: async (params) => {
          seenPrompt = String(params.contents);
          if (seenPrompt.includes('CareerSaathi AI Career Agent')) {
            return {
              text: JSON.stringify({
                weekLabel: 'Week 4',
                focusTheme: 'Build & Apply',
                nextBestAction: {
                  title: 'Ship API project',
                  module: 'Projects',
                  estimatedTime: '45 mins',
                  whyItMatters: 'Demonstrates readiness',
                },
                missingSkillsAlert: ['Docker'],
                weeklyActions: [
                  {
                    id: 'wa1',
                    day: 'Mon',
                    action: 'Write tests',
                    module: 'Projects',
                    rationale: 'Quality check',
                    completed: false,
                  },
                ],
                decisionCheckpoint: {
                  question: 'Choose focus',
                  options: ['Projects', 'DSA'],
                },
              }),
            };
          }
          return {
            text: JSON.stringify({
              reply: 'Focus on your first portfolio API before applying.',
              suggestedNext: 'Open Project Builder',
            }),
          };
        },
      },
    };

    await withServer({ getAiClient: () => mockAi }, async (baseUrl) => {
      const planRes = await fetch(`${baseUrl}/api/ai/agent-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPrompt: 'Preparing for SIH',
          stateSummary: {
            displayName: 'Ananya',
            secretInjectionShouldDrop: 'TOP_SECRET',
          },
        }),
      });
      expect(planRes.status).toBe(200);
      expect(seenPrompt).not.toContain('TOP_SECRET');
      const planBody = (await planRes.json()) as {
        agentPlan: { decisionCheckpoint: { selectedOption: string | null } };
      };
      expect(planBody.agentPlan.decisionCheckpoint.selectedOption).toBeNull();

      const blankChat = await fetch(`${baseUrl}/api/ai/agent-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   ' }),
      });
      expect(blankChat.status).toBe(400);

      const chatRes = await fetch(`${baseUrl}/api/ai/agent-chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'Should I focus on DSA or projects?' }),
      });
      expect(chatRes.status).toBe(200);
      const chatData = (await chatRes.json()) as { reply: string };
      expect(chatData.reply).toContain('portfolio API');
    });
  });

  it('handles 25 concurrent API requests cleanly within latency budget', async () => {
    const mockAi: AiClientLike = {
      models: {
        generateContent: async () => ({
          text: JSON.stringify({
            todayActions: [
              {
                id: 't1',
                priority: 1,
                title: 'Practice SQL joins',
                module: 'Learning',
                estimatedTime: '20 mins',
                whyItMatters: 'Core interview topic',
                completed: false,
              },
            ],
          }),
        }),
      },
    };

    await withServer({ getAiClient: () => mockAi }, async (baseUrl) => {
      const startedAt = performance.now();
      const responses = await Promise.all(
        Array.from({ length: 25 }, (_, idx) =>
          fetch(`${baseUrl}/api/ai/today-actions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ stateSummary: { targetGoal: `Goal ${idx}` } }),
          })
        )
      );
      const elapsedMs = performance.now() - startedAt;

      expect(responses.every((r) => r.status === 200)).toBe(true);
      expect(elapsedMs).toBeLessThan(2000);
    });
  });
});

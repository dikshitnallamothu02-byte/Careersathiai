import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): {
  status: number;
  upstreamStatus?: number;
  code: string;
  error: string;
} {
  const raw = err instanceof Error ? err.message : String(err);
  // Note: AI Studio's nginx proxy intercepts 403, 502, 503, and 504 with HTML error pages.
  // Return 401, 429, or 500 JSON responses with upstreamStatus metadata so JSON always reaches the client.
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 401,
      upstreamStatus: 403,
      code: 'API_KEY_INVALID',
      error:
        'Gemini API key is missing or unauthorized. Check Settings > Secrets; local fallback recommendations remain active.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      upstreamStatus: 429,
      code: 'RATE_LIMITED',
      error:
        'Gemini API rate limit reached. Retrying shortly or using local fallback recommendations.',
    };
  }
  if (raw.includes('UNAVAILABLE') || raw.includes('503') || raw.includes('high demand')) {
    return {
      status: 500,
      upstreamStatus: 503,
      code: 'MODEL_UNAVAILABLE',
      error:
        'Gemini AI is experiencing temporary high demand (503). Showing local fallback recommendations in the meantime.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 500,
      upstreamStatus: 404,
      code: 'MODEL_NOT_FOUND',
      error: 'Configured Gemini model was unavailable. Showing fallback recommendations.',
    };
  }
  if (raw.includes('MALFORMED_JSON') || raw.includes('EMPTY_AI_RESPONSE')) {
    return {
      status: 500,
      upstreamStatus: 502,
      code: 'INVALID_AI_RESPONSE',
      error: 'Gemini returned an incomplete or malformed response. Showing fallback recommendations.',
    };
  }
  if (
    raw.includes('ECONNREFUSED') ||
    raw.includes('ETIMEDOUT') ||
    raw.includes('fetch failed') ||
    raw.includes('network')
  ) {
    return {
      status: 500,
      upstreamStatus: 504,
      code: 'NETWORK_ERROR',
      error: 'Network timeout while reaching Gemini AI. Showing local fallback recommendations.',
    };
  }
  return {
    status: 500,
    code: 'AI_SYNTHESIS_ERROR',
    error: `AI synthesis error: ${raw.slice(0, 220)}`,
  };
}

function sanitizeText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeArray(val: unknown, maxItems = 12, itemMaxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, maxItems)
    .map((s) => s.trim().slice(0, itemMaxLen));
}

function extractAndParseJson<T>(rawText: string | undefined, endpointLabel: string): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new Error(`EMPTY_AI_RESPONSE: ${endpointLabel} returned empty text.`);
  }

  // Strip Markdown code fences (e.g., ```json ... ``` or ``` ... ```)
  let cleaned = trimmed
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  // If stray commentary surrounds the JSON object, extract from first '{' to last '}'
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    const parsed = JSON.parse(cleaned) as T;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error(`MALFORMED_JSON: ${endpointLabel} parsed to non-object.`);
    }
    return parsed;
  } catch (parseErr) {
    console.error(`[CareerSaathi AI] JSON parse failed in ${endpointLabel}:`, {
      snippet: trimmed.slice(0, 260),
      error: parseErr instanceof Error ? parseErr.message : String(parseErr),
    });
    throw new Error(
      `MALFORMED_JSON: Unable to parse structured JSON from ${endpointLabel}.`
    );
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('ECONNRESET') ||
    msg.includes('fetch failed')
  );
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  requestParams: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  endpointLabel: string
): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    const maxAttempts = model === 'gemini-4-hydrogen' ? 2 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({
          ...requestParams,
          model,
        });
        const text = (response.text ?? '').trim();
        if (!text) {
          throw new Error(`EMPTY_AI_RESPONSE: Empty response from ${model}`);
        }
        return { text, modelUsed: model };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(
          `[CareerSaathi AI] ${endpointLabel} model=${model} attempt=${attempt}/${maxAttempts} failed:`,
          msg.slice(0, 260)
        );
        // Never retry auth errors
        if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
          throw err;
        }
        if (attempt < maxAttempts && isRetryableGeminiError(err)) {
          await sleep(450 * attempt);
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

const VALID_CATEGORIES = new Set([
  'Core Engineering',
  'AI & Data',
  'Cybersecurity',
  'Product & Design',
  'Emerging Tech',
  'Interdisciplinary',
]);

function normalizeServerRecommendation(raw: Record<string, unknown>, idx: number) {
  const title = sanitizeText(raw.title, 120) || `Career Pathway ${idx + 1}`;
  const rawCategory = sanitizeText(raw.category, 60);
  const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'Interdisciplinary';
  const rawScore = Number(raw.confidenceScore);
  const confidenceScore = Number.isFinite(rawScore)
    ? Math.max(45, Math.min(98, Math.round(rawScore)))
    : Math.max(70, 90 - idx * 4);
  const skillsRequired = sanitizeArray(raw.skillsRequired, 8, 60);
  const softSkillsRequired = sanitizeArray(raw.softSkillsRequired, 6, 60);
  const beginnerRoadmap = sanitizeArray(raw.beginnerRoadmap, 6, 160);
  const recommendedProjects = sanitizeArray(raw.recommendedProjects, 5, 140);
  const starterRoles = sanitizeArray(raw.starterRoles, 5, 60);
  const alternativePathways = sanitizeArray(raw.alternativePathways, 5, 160);

  const rawComparisons = Array.isArray(raw.degreeComparisons) ? raw.degreeComparisons : [];
  const degreeComparisons = rawComparisons
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      option: sanitizeText(d.option, 120) || `${title} Track`,
      duration: sanitizeText(d.duration, 40) || '3–4 years',
      entryExams: sanitizeText(d.entryExams, 120) || 'CUET / Merit / State CET',
      pros: sanitizeText(d.pros, 200) || 'Structured academic & peer ecosystem',
      tradeoffs: sanitizeText(d.tradeoffs, 200) || 'Requires practical portfolio projects',
    }));

  return {
    id: sanitizeText(raw.id, 60) || `ai-car-${Date.now()}-${idx + 1}`,
    title,
    description:
      sanitizeText(raw.description, 320) ||
      `Build impactful solutions in ${title} using ${skillsRequired.slice(0, 2).join(' and ') || 'core analytical skills'}.`,
    category,
    confidenceScore,
    whyItFits:
      sanitizeText(raw.whyItFits, 420) ||
      `Matches your academic stage, strengths, and curiosity toward ${title}.`,
    indianPathway:
      sanitizeText(raw.indianPathway, 320) ||
      'Relevant Indian stream/degree + NPTEL/SWAYAM skill foundations + portfolio projects + internships.',
    skillsRequired: skillsRequired.length > 0 ? skillsRequired : ['Problem Solving', 'Digital Literacy'],
    softSkillsRequired:
      softSkillsRequired.length > 0
        ? softSkillsRequired
        : ['Communication', 'Structured Thinking', 'Consistency'],
    beginnerRoadmap:
      beginnerRoadmap.length > 0
        ? beginnerRoadmap
        : [
            `Learn foundations of ${skillsRequired[0] || title}`,
            'Complete 1 structured online course (NPTEL / SWAYAM)',
            'Build 1 beginner portfolio project',
          ],
    recommendedProjects:
      recommendedProjects.length > 0
        ? recommendedProjects
        : [`${title} Beginner Prototype`, `${title} Real-World Case Study`],
    learningTimeline: sanitizeText(raw.learningTimeline, 80) || '6–12 months',
    opportunitiesOutlook:
      sanitizeText(raw.opportunitiesOutlook, 280) ||
      'Strong internships, competitions, and entry-level roles across India.',
    isEmerging: Boolean(raw.isEmerging),
    starterRoles: starterRoles.length > 0 ? starterRoles : ['Trainee Intern', 'Junior Associate'],
    alternativePathways:
      alternativePathways.length > 0
        ? alternativePathways
        : ['Skill-first portfolio + online certifications'],
    degreeComparisons,
    isFallback: false,
  };
}

const SAFETY_SYSTEM_RULE =
  'You are CareerSaathi AI, a grounded career guidance companion for Indian Class 10, Class 12 / Intermediate, Diploma, B.Tech/college students, and freshers. Never guarantee college admission, exam ranks, salaries, or job placement. Clearly explain why each recommendation fits multiple signals from the student profile (subjects, activities, strengths, work style, and constraints). Keep recommendations unbiased, realistic for Indian education pathways (CBSE/ICSE/State Boards, Diploma polytechnics, JEE, CUET, NEET, IAT, IPMAT, UCEED, GATE, NPTEL, SWAYAM, state CETs, B.Tech/B.Sc/BCA/BBA/B.Des alternatives), and concise.';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiReady = Boolean(getAiClient());
    res.json({ ok: true, aiConfigured: aiReady });
  });

  // 1. AI Career Discovery: Interpret holistic onboarding assessment into >= 5 career suggestions
  app.post('/api/ai/discover', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      console.error('[CareerSaathi AI] /api/ai/discover called without GEMINI_API_KEY configured.');
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets; local fallback recommendations will be used.',
      });
    }

    try {
      const a = req.body?.assessment;
      if (!a || typeof a !== 'object') {
        return res.status(400).json({
          code: 'INVALID_INPUT',
          error: 'Student assessment payload is missing or invalid.',
        });
      }

      const payloadSummary = {
        displayName: sanitizeText(a.displayName, 80) || 'Student',
        educationLevel: sanitizeText(a.educationLevel, 64) || 'Class 10',
        streamOrBranch: sanitizeText(a.streamOrBranch, 120) || 'General / Exploring',
        subjects: sanitizeArray(a.subjects),
        interests: sanitizeArray(a.interests),
        favoriteActivities: sanitizeArray(a.favoriteActivities),
        strengths: sanitizeArray(a.strengths),
        workStyle: sanitizeText(a.workStyle, 120) || 'Hands-on building & prototyping',
        ambitions:
          sanitizeText(a.ambitions, 240) ||
          'Explore career options aligned to my subjects and strengths.',
        currentSkills: sanitizeArray(a.currentSkills),
        hoursPerWeek: Math.max(2, Math.min(60, Number(a.hoursPerWeek) || 8)),
        constraints: sanitizeText(a.constraints, 240) || 'Prefer accessible resources',
      };

      const { text, modelUsed } = await callGeminiWithRetry(
        ai,
        {
          contents: `Analyze this student's holistic profile and generate at least 5 (ideally 5 or 6) personalized career recommendations tailored to Indian education and skill pathways (consider Software Engineering, Cybersecurity, AI & ML, Data Science, Healthcare/Medicine/Biotechnology, Business/Entrepreneurship/Product, Electronics/Robotics, UI/UX Design, or Emerging Tech based directly on what the student actually wrote). If some profile lists are empty or sparse, acknowledge that and provide well-rounded options fitting their education level and available answers. Respect their weekly time budget and constraints.

Every career recommendation MUST include:
- title (career name)
- description (concise 1–2 sentence overview)
- whyItFits (specific link to the student's inputs)
- indianPathway (required Indian education & exams)
- skillsRequired (technical skills)
- softSkillsRequired (soft skills)
- beginnerRoadmap (3–4 concrete starter steps)
- recommendedProjects (2–3 beginner-to-intermediate hands-on projects)
- opportunitiesOutlook (future roles & Indian outlook)
- alternativePathways (alternative routes)
- confidenceScore (match score out of 100, e.g. 68–95)

Student Profile:
${JSON.stringify(payloadSummary, null, 2)}`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      category: {
                        type: Type.STRING,
                        enum: [
                          'Core Engineering',
                          'AI & Data',
                          'Cybersecurity',
                          'Product & Design',
                          'Emerging Tech',
                          'Interdisciplinary',
                        ],
                      },
                      confidenceScore: { type: Type.NUMBER },
                      whyItFits: { type: Type.STRING },
                      indianPathway: { type: Type.STRING },
                      skillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
                      softSkillsRequired: { type: Type.ARRAY, items: { type: Type.STRING } },
                      beginnerRoadmap: { type: Type.ARRAY, items: { type: Type.STRING } },
                      recommendedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                      learningTimeline: { type: Type.STRING },
                      opportunitiesOutlook: { type: Type.STRING },
                      isEmerging: { type: Type.BOOLEAN },
                      starterRoles: { type: Type.ARRAY, items: { type: Type.STRING } },
                      alternativePathways: { type: Type.ARRAY, items: { type: Type.STRING } },
                      degreeComparisons: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            option: { type: Type.STRING },
                            duration: { type: Type.STRING },
                            entryExams: { type: Type.STRING },
                            pros: { type: Type.STRING },
                            tradeoffs: { type: Type.STRING },
                          },
                          required: ['option', 'duration', 'entryExams', 'pros', 'tradeoffs'],
                        },
                      },
                    },
                    required: [
                      'id',
                      'title',
                      'description',
                      'category',
                      'confidenceScore',
                      'whyItFits',
                      'indianPathway',
                      'skillsRequired',
                      'softSkillsRequired',
                      'beginnerRoadmap',
                      'recommendedProjects',
                      'learningTimeline',
                      'opportunitiesOutlook',
                      'isEmerging',
                      'starterRoles',
                      'alternativePathways',
                      'degreeComparisons',
                    ],
                  },
                },
              },
              required: ['recommendations'],
            },
          },
        },
        '/api/ai/discover'
      );

      const parsed = extractAndParseJson<{ recommendations?: unknown[] }>(text, '/api/ai/discover');
      if (!Array.isArray(parsed.recommendations) || parsed.recommendations.length === 0) {
        console.error('[CareerSaathi AI] /api/ai/discover returned 0 recommendations.');
        return res.status(500).json({
          code: 'EMPTY_RECOMMENDATIONS',
          error: 'Gemini returned an empty recommendations list. Falling back to local career engine.',
        });
      }

      const normalized = parsed.recommendations
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item, idx) => normalizeServerRecommendation(item, idx));

      if (normalized.length === 0) {
        return res.status(500).json({
          code: 'INVALID_RECOMMENDATIONS',
          error: 'Received invalid recommendation items from Gemini.',
        });
      }

      return res.json({
        source: 'gemini',
        modelUsed,
        recommendations: normalized,
      });
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/discover error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({
        code: mapped.code,
        upstreamStatus: mapped.upstreamStatus,
        error: mapped.error,
      });
    }
  });

  // 2. Personal Career Roadmap Generator
  app.post('/api/ai/roadmap', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160);
      const assessment = req.body?.assessment ?? {};
      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Generate a realistic, milestone-driven career roadmap of 6 milestones (2 Immediate 0–3 Months, 2 Short-Term 3–9 Months, 2 Long-Term 9–24 Months) for this Indian student pursuing "${targetGoal}". Cover Education, Skills & Courses, Certifications, Practical Assignments & Projects, Hackathons & Internships, and Interview & Job Readiness. Respect their education level (${sanitizeText(assessment.educationLevel, 64)}), stream (${sanitizeText(assessment.streamOrBranch, 120)}), weekly hours (${Number(assessment.hoursPerWeek) || 8}), and constraints (${sanitizeText(assessment.constraints, 200)}).`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                milestones: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      phase: {
                        type: Type.STRING,
                        enum: [
                          'Immediate (0–3 Months)',
                          'Short-Term (3–9 Months)',
                          'Long-Term (9–24 Months)',
                        ],
                      },
                      milestoneType: {
                        type: Type.STRING,
                        enum: [
                          'Education',
                          'Skills & Course',
                          'Certification',
                          'Assignment & Project',
                          'Hackathon & Internship',
                          'Interview & Job Readiness',
                        ],
                      },
                      title: { type: Type.STRING },
                      timeline: { type: Type.STRING },
                      description: { type: Type.STRING },
                      prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
                      deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                      status: { type: Type.STRING, enum: ['completed', 'in_progress', 'upcoming'] },
                    },
                    required: [
                      'id',
                      'phase',
                      'milestoneType',
                      'title',
                      'timeline',
                      'description',
                      'prerequisites',
                      'deliverables',
                      'status',
                    ],
                  },
                },
              },
              required: ['milestones'],
            },
          },
        },
        '/api/ai/roadmap'
      );

      const parsed = extractAndParseJson<{ milestones?: unknown[] }>(text, '/api/ai/roadmap');
      if (!Array.isArray(parsed.milestones) || parsed.milestones.length === 0) {
        return res.status(500).json({ error: 'Received invalid roadmap format from AI.' });
      }
      return res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/roadmap error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 3. AI Learning Studio: Skill-gap analysis, Beginner/Intermediate/Advanced tiers, coding challenge, quiz, practical exercise
  app.post('/api/ai/learning-plan', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160);
      const assessment = req.body?.assessment ?? {};
      const focusTopic = sanitizeText(req.body?.focusTopic, 100);

      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Create a personalized Learning Studio plan for an Indian student aiming for "${targetGoal}"${focusTopic ? ` with focus on "${focusTopic}"` : ''}.
Education: ${sanitizeText(assessment.educationLevel, 64)} (${sanitizeText(assessment.streamOrBranch, 120)})
Current skills: ${sanitizeArray(assessment.currentSkills).join(', ') || 'Foundational'}
Weekly hours available: ${Number(assessment.hoursPerWeek) || 8}
Include:
1. 4 skill gaps with levelBand (Beginner/Intermediate/Advanced).
2. skillLevels grouped into beginner (3 skills), intermediate (3 skills), advanced (3 skills).
3. 4 free/accessible Indian-friendly learning resources (NPTEL, SWAYAM, freeCodeCamp, CS50, MDN, TryHackMe, OWASP, official docs with valid https URLs).
4. 5-day weekly schedule fitting their hours + 4 daily tasks.
5. 3 MCQ quiz questions with explanations.
6. 1 codingChallenge (title, language, prompt, starterCode, hint, solutionOutline).
7. 1 hands-on practicalExercise.`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                skillGaps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skill: { type: Type.STRING },
                      currentLevel: { type: Type.NUMBER },
                      targetLevel: { type: Type.NUMBER },
                      priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                      levelBand: {
                        type: Type.STRING,
                        enum: ['Beginner', 'Intermediate', 'Advanced'],
                      },
                      reason: { type: Type.STRING },
                    },
                    required: ['skill', 'currentLevel', 'targetLevel', 'priority', 'levelBand', 'reason'],
                  },
                },
                skillLevels: {
                  type: Type.OBJECT,
                  properties: {
                    beginner: { type: Type.ARRAY, items: { type: Type.STRING } },
                    intermediate: { type: Type.ARRAY, items: { type: Type.STRING } },
                    advanced: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['beginner', 'intermediate', 'advanced'],
                },
                resources: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      provider: { type: Type.STRING },
                      type: { type: Type.STRING, enum: ['Course', 'Docs', 'Practice', 'Video'] },
                      cost: { type: Type.STRING, enum: ['Free', 'Freemium'] },
                      url: { type: Type.STRING },
                      duration: { type: Type.STRING },
                      skillTag: { type: Type.STRING },
                    },
                    required: ['id', 'title', 'provider', 'type', 'cost', 'url', 'duration', 'skillTag'],
                  },
                },
                weeklySchedule: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      day: { type: Type.STRING },
                      focus: { type: Type.STRING },
                      hours: { type: Type.NUMBER },
                      completed: { type: Type.BOOLEAN },
                    },
                    required: ['day', 'focus', 'hours', 'completed'],
                  },
                },
                dailyTasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      durationMins: { type: Type.NUMBER },
                      category: { type: Type.STRING },
                      completed: { type: Type.BOOLEAN },
                    },
                    required: ['id', 'title', 'durationMins', 'category', 'completed'],
                  },
                },
                quiz: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    questions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          question: { type: Type.STRING },
                          options: { type: Type.ARRAY, items: { type: Type.STRING } },
                          correctIndex: { type: Type.NUMBER },
                          explanation: { type: Type.STRING },
                        },
                        required: ['id', 'question', 'options', 'correctIndex', 'explanation'],
                      },
                    },
                  },
                  required: ['topic', 'questions'],
                },
                codingChallenge: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    language: { type: Type.STRING },
                    prompt: { type: Type.STRING },
                    starterCode: { type: Type.STRING },
                    hint: { type: Type.STRING },
                    solutionOutline: { type: Type.STRING },
                    completed: { type: Type.BOOLEAN },
                  },
                  required: [
                    'title',
                    'language',
                    'prompt',
                    'starterCode',
                    'hint',
                    'solutionOutline',
                    'completed',
                  ],
                },
                practicalExercise: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    completed: { type: Type.BOOLEAN },
                  },
                  required: ['title', 'objective', 'steps', 'completed'],
                },
              },
              required: [
                'skillGaps',
                'skillLevels',
                'resources',
                'weeklySchedule',
                'dailyTasks',
                'quiz',
                'codingChallenge',
                'practicalExercise',
              ],
            },
          },
        },
        '/api/ai/learning-plan'
      );

      const parsed = extractAndParseJson<Record<string, unknown>>(text, '/api/ai/learning-plan');
      return res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/learning-plan error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 4. Project Builder Recommendations (with Problem Statement, Learning Objectives, and GitHub Publishing Guidance)
  app.post('/api/ai/projects', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160);
      const assessment = req.body?.assessment ?? {};

      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Design 3 progressive hands-on projects (1 Beginner, 1 Intermediate, 1 Advanced) tailored for an Indian student targeting "${targetGoal}" at level "${sanitizeText(assessment.educationLevel, 64)}" with current skills [${sanitizeArray(assessment.currentSkills).join(', ')}]. Each project must include problemStatement, summary, whyThisProject, techStack, 3 learningObjectives, 4 actionable build steps, expectedOutcome, portfolioTip, and 3 githubGuidance publishing tips.`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                projects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      level: { type: Type.STRING, enum: ['Beginner', 'Intermediate', 'Advanced'] },
                      estimatedWeeks: { type: Type.NUMBER },
                      problemStatement: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      whyThisProject: { type: Type.STRING },
                      techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
                      learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                      steps: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            id: { type: Type.STRING },
                            title: { type: Type.STRING },
                            done: { type: Type.BOOLEAN },
                          },
                          required: ['id', 'title', 'done'],
                        },
                      },
                      expectedOutcome: { type: Type.STRING },
                      portfolioTip: { type: Type.STRING },
                      githubGuidance: { type: Type.ARRAY, items: { type: Type.STRING } },
                      status: {
                        type: Type.STRING,
                        enum: ['not_started', 'in_progress', 'completed'],
                      },
                    },
                    required: [
                      'id',
                      'title',
                      'level',
                      'estimatedWeeks',
                      'problemStatement',
                      'summary',
                      'whyThisProject',
                      'techStack',
                      'learningObjectives',
                      'steps',
                      'expectedOutcome',
                      'portfolioTip',
                      'githubGuidance',
                      'status',
                    ],
                  },
                },
              },
              required: ['projects'],
            },
          },
        },
        '/api/ai/projects'
      );

      const parsed = extractAndParseJson<Record<string, unknown>>(text, '/api/ai/projects');
      return res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/projects error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 5. "What Should I Do Today?" — Daily 3-Action Recommendation Engine
  app.post('/api/ai/today-actions', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const stateSummary = req.body?.stateSummary ?? {};
      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Generate exactly 3 prioritized daily actions for today ("What Should I Do Today?") based on this student's current progress across Learning, Projects, Roadmap, and Opportunities:\n${JSON.stringify(stateSummary, null, 2)}\nEach action must be realistic for a single study session and explain clearly why it matters today.`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                todayActions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      priority: { type: Type.INTEGER },
                      title: { type: Type.STRING },
                      module: {
                        type: Type.STRING,
                        enum: ['Roadmap', 'Learning', 'Projects', 'Opportunities'],
                      },
                      estimatedTime: { type: Type.STRING },
                      whyItMatters: { type: Type.STRING },
                      completed: { type: Type.BOOLEAN },
                    },
                    required: [
                      'id',
                      'priority',
                      'title',
                      'module',
                      'estimatedTime',
                      'whyItMatters',
                      'completed',
                    ],
                  },
                },
              },
              required: ['todayActions'],
            },
          },
        },
        '/api/ai/today-actions'
      );

      const parsed = extractAndParseJson<Record<string, unknown>>(text, '/api/ai/today-actions');
      return res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/today-actions error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 6. AI Career Agent: Weekly Synthesis & Next Best Action
  app.post('/api/ai/agent-plan', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const stateSummary = req.body?.stateSummary ?? {};
      const userPrompt = sanitizeText(req.body?.userPrompt, 300);

      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Act as the CareerSaathi AI Career Agent connecting Roadmap, Learning Studio, Project Lab, and Opportunity Hub.
Student context:
${JSON.stringify(stateSummary, null, 2)}
${userPrompt ? `Student's specific check-in request: "${userPrompt}"` : ''}

Produce an actionable weekly plan, pinpoint the single Next Best Action with clear rationale, list 3 missing skills to address, and pose 1 empowering decision checkpoint so the student stays in control of their career direction.`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                weekLabel: { type: Type.STRING },
                focusTheme: { type: Type.STRING },
                nextBestAction: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    module: {
                      type: Type.STRING,
                      enum: ['Roadmap', 'Learning', 'Projects', 'Opportunities'],
                    },
                    estimatedTime: { type: Type.STRING },
                    whyItMatters: { type: Type.STRING },
                  },
                  required: ['title', 'module', 'estimatedTime', 'whyItMatters'],
                },
                missingSkillsAlert: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                weeklyActions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      day: { type: Type.STRING },
                      action: { type: Type.STRING },
                      module: {
                        type: Type.STRING,
                        enum: ['Roadmap', 'Learning', 'Projects', 'Opportunities'],
                      },
                      rationale: { type: Type.STRING },
                      completed: { type: Type.BOOLEAN },
                    },
                    required: ['id', 'day', 'action', 'module', 'rationale', 'completed'],
                  },
                },
                decisionCheckpoint: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    selectedOption: { type: Type.STRING },
                  },
                  required: ['question', 'options'],
                },
              },
              required: [
                'weekLabel',
                'focusTheme',
                'nextBestAction',
                'missingSkillsAlert',
                'weeklyActions',
                'decisionCheckpoint',
              ],
            },
          },
        },
        '/api/ai/agent-plan'
      );

      const parsed = extractAndParseJson<{ decisionCheckpoint?: { selectedOption?: string | null } }>(
        text,
        '/api/ai/agent-plan'
      );
      if (parsed.decisionCheckpoint && parsed.decisionCheckpoint.selectedOption === undefined) {
        parsed.decisionCheckpoint.selectedOption = null;
      }
      return res.json({ agentPlan: parsed });
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/agent-plan error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  // 7. Context-Aware AI Career Agent Chat
  app.post('/api/ai/agent-chat', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(500).json({
        code: 'MISSING_API_KEY',
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or use Demo Mode.',
      });
    }

    try {
      const message = sanitizeText(req.body?.message, 500);
      if (!message) {
        return res.status(400).json({ error: 'Please enter a message for the Career Agent.' });
      }
      const stateSummary = req.body?.stateSummary ?? {};

      const { text } = await callGeminiWithRetry(
        ai,
        {
          contents: `Respond to this student's question using their exact live CareerSaathi profile, roadmap progress, skill gaps, projects, and tracked opportunities. Be specific, constructive, and grounded in Indian academic & industry reality.\n\nLive Student Context:\n${JSON.stringify(stateSummary, null, 2)}\n\nStudent Question: "${message}"`,
          config: {
            systemInstruction: SAFETY_SYSTEM_RULE,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING },
                suggestedNext: { type: Type.STRING },
              },
              required: ['reply', 'suggestedNext'],
            },
          },
        },
        '/api/ai/agent-chat'
      );

      const parsed = extractAndParseJson<Record<string, unknown>>(text, '/api/ai/agent-chat');
      return res.json(parsed);
    } catch (err) {
      const mapped = formatGeminiError(err);
      console.error('[CareerSaathi AI] /api/ai/agent-chat error:', mapped.code, mapped.error);
      return res.status(mapped.status).json({ error: mapped.error });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CareerSaathi AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CareerSaathi AI server:', err);
  process.exit(1);
});

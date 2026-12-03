import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import { Type } from '@google/genai';
import {
  type AiClientLike,
  callGeminiWithRetry,
  DISCOVERY_RESPONSE_SCHEMA,
  extractAndParseJson,
  formatGeminiError,
  getAiClient,
  normalizeServerRecommendation,
  SAFETY_SYSTEM_RULE,
  sanitizeArray,
  sanitizeAssessmentPayload,
  sanitizeHttpUrl,
  sanitizeStateSummary,
  sanitizeText,
} from './aiHelpers.ts';
import {
  createCorsMiddleware,
  createRateLimiter,
  createSecurityHeadersMiddleware,
  type RateLimiterOptions,
} from './security.ts';

export interface ServerAppDependencies {
  getAiClient?: () => AiClientLike | null;
  callGemini?: typeof callGeminiWithRetry;
  sleep?: (ms: number) => Promise<void>;
  rateLimit?: RateLimiterOptions | false;
  allowedOrigins?: string[];
}

function sendAiError(res: Response, endpoint: string, err: unknown) {
  const mapped = formatGeminiError(err);
  console.error(`[CareerSaathi AI] ${endpoint} error:`, mapped.code, mapped.error);
  return res.status(mapped.status).json({
    code: mapped.code,
    upstreamStatus: mapped.upstreamStatus,
    error: mapped.error,
  });
}

function sanitizeLearningPlanUrls(plan: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(plan.resources)) return plan;
  return {
    ...plan,
    resources: plan.resources.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const r = item as Record<string, unknown>;
      return {
        ...r,
        url: sanitizeHttpUrl(r.url) || 'https://nptel.ac.in',
      };
    }),
  };
}

export function createApiApp(deps: ServerAppDependencies = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(createSecurityHeadersMiddleware());
  app.use(createCorsMiddleware(deps.allowedOrigins));
  app.use(express.json({ limit: '256kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (!err) return next();
    const errObj = err as { type?: string; status?: number };
    if (errObj.type === 'entity.too.large' || errObj.status === 413) {
      return res.status(413).json({
        code: 'PAYLOAD_TOO_LARGE',
        error: 'Request payload exceeds the 256 KB limit.',
      });
    }
    if (err instanceof SyntaxError || errObj.type === 'entity.parse.failed') {
      return res.status(400).json({
        code: 'INVALID_JSON',
        error: 'Request body must be valid JSON.',
      });
    }
    return res.status(500).json({
      code: 'INTERNAL_SERVER_ERROR',
      error: 'An unexpected server error occurred.',
    });
  });

  if (deps.rateLimit !== false) {
    app.use('/api/ai', createRateLimiter(deps.rateLimit));
  }

  const resolveAiClient = deps.getAiClient ?? (() => getAiClient());
  const invokeGemini = deps.callGemini ?? callGeminiWithRetry;
  const sleepFn = deps.sleep;

  function requireAi(res: Response, endpointLabel: string): AiClientLike | null {
    const ai = resolveAiClient();
    if (!ai) {
      console.error(`[CareerSaathi AI] ${endpointLabel} called without GEMINI_API_KEY configured.`);
      res.status(500).json({
        code: 'MISSING_API_KEY',
        error:
          'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets; local fallback recommendations remain active.',
      });
      return null;
    }
    return ai;
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiReady = Boolean(resolveAiClient());
    res.json({ ok: true, aiConfigured: aiReady });
  });

  // 1. AI Career Discovery: Interpret holistic onboarding assessment into >= 5 career suggestions
  app.post('/api/ai/discover', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/discover');
    if (!ai) return;

    try {
      const a = req.body?.assessment;
      if (!a || typeof a !== 'object' || Array.isArray(a)) {
        return res.status(400).json({
          code: 'INVALID_INPUT',
          error: 'Student assessment payload is missing or invalid.',
        });
      }

      const payloadSummary = sanitizeAssessmentPayload(a as Record<string, unknown>);

      const { text, modelUsed } = await invokeGemini(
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
            responseSchema: DISCOVERY_RESPONSE_SCHEMA,
          },
        },
        '/api/ai/discover',
        sleepFn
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
      return sendAiError(res, '/api/ai/discover', err);
    }
  });

  // 2. Personal Career Roadmap Generator
  app.post('/api/ai/roadmap', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/roadmap');
    if (!ai) return;

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160);
      if (!targetGoal) {
        return res.status(400).json({
          code: 'INVALID_INPUT',
          error: 'A target career goal is required to generate a roadmap.',
        });
      }
      const rawAssessment =
        req.body?.assessment &&
        typeof req.body.assessment === 'object' &&
        !Array.isArray(req.body.assessment)
          ? sanitizeAssessmentPayload(req.body.assessment as Record<string, unknown>)
          : sanitizeAssessmentPayload({});
      const { text } = await invokeGemini(
        ai,
        {
          contents: `Generate a realistic, milestone-driven career roadmap of 6 milestones (2 Immediate 0–3 Months, 2 Short-Term 3–9 Months, 2 Long-Term 9–24 Months) for this Indian student pursuing "${targetGoal}". Cover Education, Skills & Courses, Certifications, Practical Assignments & Projects, Hackathons & Internships, and Interview & Job Readiness. Respect their education level (${rawAssessment.educationLevel}), stream (${rawAssessment.streamOrBranch}), weekly hours (${rawAssessment.hoursPerWeek}), and constraints (${rawAssessment.constraints}).`,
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
        '/api/ai/roadmap',
        sleepFn
      );

      const parsed = extractAndParseJson<{ milestones?: unknown[] }>(text, '/api/ai/roadmap');
      if (!Array.isArray(parsed.milestones) || parsed.milestones.length === 0) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received invalid roadmap format from AI.',
        });
      }
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, '/api/ai/roadmap', err);
    }
  });

  // 3. AI Learning Studio
  app.post('/api/ai/learning-plan', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/learning-plan');
    if (!ai) return;

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160) || 'Technology & Problem Solving';
      const assessment =
        req.body?.assessment &&
        typeof req.body.assessment === 'object' &&
        !Array.isArray(req.body.assessment)
          ? sanitizeAssessmentPayload(req.body.assessment as Record<string, unknown>)
          : sanitizeAssessmentPayload({});
      const focusTopic = sanitizeText(req.body?.focusTopic, 100);

      const { text } = await invokeGemini(
        ai,
        {
          contents: `Create a personalized Learning Studio plan for an Indian student aiming for "${targetGoal}"${focusTopic ? ` with focus on "${focusTopic}"` : ''}.
Education: ${assessment.educationLevel} (${assessment.streamOrBranch})
Current skills: ${assessment.currentSkills.join(', ') || 'Foundational'}
Weekly hours available: ${assessment.hoursPerWeek}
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
        '/api/ai/learning-plan',
        sleepFn
      );

      const parsed = extractAndParseJson<Record<string, unknown>>(text, '/api/ai/learning-plan');
      if (!Array.isArray(parsed.skillGaps) || !parsed.skillLevels) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received incomplete learning plan format from AI.',
        });
      }
      return res.json(sanitizeLearningPlanUrls(parsed));
    } catch (err) {
      return sendAiError(res, '/api/ai/learning-plan', err);
    }
  });

  // 4. Project Builder Recommendations
  app.post('/api/ai/projects', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/projects');
    if (!ai) return;

    try {
      const targetGoal = sanitizeText(req.body?.targetGoal, 160) || 'Software Engineering';
      const assessment =
        req.body?.assessment &&
        typeof req.body.assessment === 'object' &&
        !Array.isArray(req.body.assessment)
          ? sanitizeAssessmentPayload(req.body.assessment as Record<string, unknown>)
          : sanitizeAssessmentPayload({});

      const { text } = await invokeGemini(
        ai,
        {
          contents: `Design 3 progressive hands-on projects (1 Beginner, 1 Intermediate, 1 Advanced) tailored for an Indian student targeting "${targetGoal}" at level "${assessment.educationLevel}" with current skills [${assessment.currentSkills.join(', ')}]. Each project must include problemStatement, summary, whyThisProject, techStack, 3 learningObjectives, 4 actionable build steps, expectedOutcome, portfolioTip, and 3 githubGuidance publishing tips.`,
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
        '/api/ai/projects',
        sleepFn
      );

      const parsed = extractAndParseJson<{ projects?: unknown[] }>(text, '/api/ai/projects');
      if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received empty projects list from AI.',
        });
      }
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, '/api/ai/projects', err);
    }
  });

  // 5. "What Should I Do Today?"
  app.post('/api/ai/today-actions', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/today-actions');
    if (!ai) return;

    try {
      const stateSummary = sanitizeStateSummary(req.body?.stateSummary);
      const { text } = await invokeGemini(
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
        '/api/ai/today-actions',
        sleepFn
      );

      const parsed = extractAndParseJson<{ todayActions?: unknown[] }>(
        text,
        '/api/ai/today-actions'
      );
      if (!Array.isArray(parsed.todayActions) || parsed.todayActions.length === 0) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received empty daily actions list from AI.',
        });
      }
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, '/api/ai/today-actions', err);
    }
  });

  // 6. AI Career Agent: Weekly Synthesis & Next Best Action
  app.post('/api/ai/agent-plan', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/agent-plan');
    if (!ai) return;

    try {
      const stateSummary = sanitizeStateSummary(req.body?.stateSummary);
      const userPrompt = sanitizeText(req.body?.userPrompt, 300);

      const { text } = await invokeGemini(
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
        '/api/ai/agent-plan',
        sleepFn
      );

      const parsed = extractAndParseJson<{
        nextBestAction?: unknown;
        weeklyActions?: unknown[];
        decisionCheckpoint?: { selectedOption?: string | null };
      }>(text, '/api/ai/agent-plan');
      if (!parsed.nextBestAction || !Array.isArray(parsed.weeklyActions)) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received incomplete weekly agent plan from AI.',
        });
      }
      if (parsed.decisionCheckpoint && parsed.decisionCheckpoint.selectedOption === undefined) {
        parsed.decisionCheckpoint.selectedOption = null;
      }
      return res.json({ agentPlan: parsed });
    } catch (err) {
      return sendAiError(res, '/api/ai/agent-plan', err);
    }
  });

  // 7. Context-Aware AI Career Agent Chat
  app.post('/api/ai/agent-chat', async (req: Request, res: Response) => {
    const ai = requireAi(res, '/api/ai/agent-chat');
    if (!ai) return;

    try {
      const message = sanitizeText(req.body?.message, 500);
      if (!message) {
        return res.status(400).json({
          code: 'INVALID_INPUT',
          error: 'Please enter a message for the Career Agent.',
        });
      }
      const stateSummary = sanitizeStateSummary(req.body?.stateSummary);

      const { text } = await invokeGemini(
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
        '/api/ai/agent-chat',
        sleepFn
      );

      const parsed = extractAndParseJson<{ reply?: unknown; suggestedNext?: unknown }>(
        text,
        '/api/ai/agent-chat'
      );
      if (typeof parsed.reply !== 'string' || parsed.reply.trim().length === 0) {
        return res.status(500).json({
          code: 'INVALID_AI_RESPONSE',
          error: 'Received empty reply from Career Agent AI.',
        });
      }
      return res.json(parsed);
    } catch (err) {
      return sendAiError(res, '/api/ai/agent-chat', err);
    }
  });

  return app;
}

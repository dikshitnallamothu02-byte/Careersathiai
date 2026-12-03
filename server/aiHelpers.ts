import { GoogleGenAI, Type } from '@google/genai';

export interface AiClientLike {
  models: {
    generateContent: (
      params: Parameters<GoogleGenAI['models']['generateContent']>[0]
    ) => Promise<{ text?: string }>;
  };
}

export interface FormattedAiError {
  status: number;
  upstreamStatus?: number;
  code: string;
  error: string;
}

export interface AssessmentPayloadSummary {
  displayName: string;
  educationLevel: string;
  streamOrBranch: string;
  subjects: string[];
  interests: string[];
  favoriteActivities: string[];
  strengths: string[];
  workStyle: string;
  ambitions: string;
  currentSkills: string[];
  hoursPerWeek: number;
  constraints: string;
}

export const SAFETY_SYSTEM_RULE =
  'You are CareerSaathi AI, a grounded career guidance companion for Indian Class 10, Class 12 / Intermediate, Diploma, B.Tech/college students, and freshers. Never guarantee college admission, exam ranks, salaries, or job placement. Clearly explain why each recommendation fits multiple signals from the student profile (subjects, activities, strengths, work style, and constraints). Keep recommendations unbiased, realistic for Indian education pathways (CBSE/ICSE/State Boards, Diploma polytechnics, JEE, CUET, NEET, IAT, IPMAT, UCEED, GATE, NPTEL, SWAYAM, state CETs, B.Tech/B.Sc/BCA/BBA/B.Des alternatives), and concise.';

export const VALID_CATEGORIES = new Set([
  'Core Engineering',
  'AI & Data',
  'Cybersecurity',
  'Product & Design',
  'Emerging Tech',
  'Interdisciplinary',
]);

export function getAiClient(apiKeyOverride?: string): GoogleGenAI | null {
  const apiKey = (apiKeyOverride ?? process.env.GEMINI_API_KEY ?? '').trim();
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

export function formatGeminiError(err: unknown): FormattedAiError {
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

export function sanitizeText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  // Strip null bytes and ASCII control characters (except tab/newline)
  // eslint-disable-next-line no-control-regex
  const cleaned = val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return cleaned.trim().slice(0, maxLen);
}

export function sanitizeArray(val: unknown, maxItems = 12, itemMaxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string' && sanitizeText(item, itemMaxLen).length > 0)
    .slice(0, maxItems)
    .map((s) => sanitizeText(s, itemMaxLen));
}

export function sanitizeHttpUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export interface SanitizedStateSummary {
  displayName: string;
  educationLevel: string;
  streamOrBranch: string;
  targetGoal: string;
  hoursPerWeek: number;
  constraints: string;
  currentSkills: string[];
  roadmapCompleted: number;
  roadmapTotal: number;
  highPrioritySkillGaps: string[];
  projectsInProgress: string[];
  trackedOpportunitiesCount: number;
}

function clampCount(val: unknown, max = 100): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(max, Math.round(num)));
}

export function sanitizeStateSummary(raw: unknown): SanitizedStateSummary {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
  return {
    displayName: sanitizeText(obj.displayName, 80) || 'Student',
    educationLevel: sanitizeText(obj.educationLevel, 64) || 'Class 10',
    streamOrBranch: sanitizeText(obj.streamOrBranch, 120) || 'General',
    targetGoal: sanitizeText(obj.targetGoal, 160) || 'Career Exploration',
    hoursPerWeek: Math.max(2, Math.min(60, Math.round(Number(obj.hoursPerWeek) || 8))),
    constraints: sanitizeText(obj.constraints, 240) || 'Prefer accessible resources',
    currentSkills: sanitizeArray(obj.currentSkills, 12, 60),
    roadmapCompleted: clampCount(obj.roadmapCompleted, 50),
    roadmapTotal: clampCount(obj.roadmapTotal, 50),
    highPrioritySkillGaps: sanitizeArray(obj.highPrioritySkillGaps, 8, 80),
    projectsInProgress: sanitizeArray(obj.projectsInProgress, 8, 120),
    trackedOpportunitiesCount: clampCount(obj.trackedOpportunitiesCount, 100),
  };
}

export function sanitizeAssessmentPayload(raw: Record<string, unknown>): AssessmentPayloadSummary {
  return {
    displayName: sanitizeText(raw.displayName, 80) || 'Student',
    educationLevel: sanitizeText(raw.educationLevel, 64) || 'Class 10',
    streamOrBranch: sanitizeText(raw.streamOrBranch, 120) || 'General / Exploring',
    subjects: sanitizeArray(raw.subjects),
    interests: sanitizeArray(raw.interests),
    favoriteActivities: sanitizeArray(raw.favoriteActivities),
    strengths: sanitizeArray(raw.strengths),
    workStyle: sanitizeText(raw.workStyle, 120) || 'Hands-on building & prototyping',
    ambitions:
      sanitizeText(raw.ambitions, 240) ||
      'Explore career options aligned to my subjects and strengths.',
    currentSkills: sanitizeArray(raw.currentSkills),
    hoursPerWeek: Math.max(2, Math.min(60, Math.round(Number(raw.hoursPerWeek) || 8))),
    constraints: sanitizeText(raw.constraints, 240) || 'Prefer accessible resources',
  };
}

export function extractAndParseJson<T>(rawText: string | undefined, endpointLabel: string): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new Error(`EMPTY_AI_RESPONSE: ${endpointLabel} returned empty text.`);
  }

  let cleaned = trimmed
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```\s*$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  try {
    const parsed = JSON.parse(cleaned) as T;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`MALFORMED_JSON: ${endpointLabel} parsed to non-object.`);
    }
    return parsed;
  } catch (parseErr) {
    console.error(`[CareerSaathi AI] JSON parse failed in ${endpointLabel}:`, {
      snippet: trimmed.slice(0, 260),
      error: parseErr instanceof Error ? parseErr.message : String(parseErr),
    });
    throw new Error(`MALFORMED_JSON: Unable to parse structured JSON from ${endpointLabel}.`);
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableGeminiError(err: unknown): boolean {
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

export async function callGeminiWithRetry(
  ai: AiClientLike,
  requestParams: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  endpointLabel: string,
  sleepFn: (ms: number) => Promise<void> = defaultSleep
): Promise<{ text: string; modelUsed: string }> {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'] as const;
  let lastError: unknown = null;

  for (const model of modelsToTry) {
    const maxAttempts = 2;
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
        if (
          msg.includes('API_KEY_INVALID') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('403')
        ) {
          throw err;
        }
        if (attempt < maxAttempts && isRetryableGeminiError(err)) {
          await sleepFn(450 * attempt);
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function normalizeServerRecommendation(raw: Record<string, unknown>, idx: number) {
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

export const DISCOVERY_RESPONSE_SCHEMA = {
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
};

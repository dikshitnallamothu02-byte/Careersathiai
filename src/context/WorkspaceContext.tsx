import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  loadUserWorkspace,
  saveUserWorkspace,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../lib/firebase';
import { buildAgentStateSummary } from '../lib/careerUtils';
import {
  CLASS_10_DEMO_STATE,
  CSE_COLLEGE_DEMO_STATE,
  createBlankWorkspace,
} from '../data/demoJourneys';
import {
  buildLocalAgentChatReply,
  buildLocalAgentPlan,
  buildLocalLearningPlan,
  buildLocalProjects,
  buildLocalTodayActions,
  buildRoadmapFromCareer,
  generateLocalFallbackRecommendations,
  normalizeAssessmentProfile,
  normalizeCareerRecommendation,
} from '../data/careerFallbackEngine';
import type {
  AgentChatMessage,
  AppRoute,
  AssessmentProfile,
  CareerAgentPlan,
  CareerRecommendation,
  LearningStudioState,
  ProjectIdea,
  RecommendationMeta,
  RoadmapMilestone,
  StudentWorkspaceState,
  TodayAction,
  TrackedOpportunity,
} from '../types/career';

const LOCAL_STORAGE_KEY = 'careersaathi_workspace_v2';
const AUTH_LOCK_KEY = 'careersaathi_require_google_auth';

interface WorkspaceContextValue {
  route: AppRoute;
  setRoute: (r: AppRoute) => void;
  workspace: StudentWorkspaceState;
  user: User | null;
  authReady: boolean;
  requireGoogleGate: boolean;
  setRequireGoogleGate: (val: boolean) => void;
  showAuthModal: boolean;
  setShowAuthModal: (val: boolean) => void;
  syncStatus: 'demo' | 'synced' | 'saving' | 'error';
  aiConfigured: boolean;
  aiLoading: string | null;
  aiError: string | null;
  recommendationMeta: RecommendationMeta;
  preferredCompareCareerId: string | null;
  setPreferredCompareCareerId: (id: string | null) => void;
  clearAiError: () => void;
  switchJourney: (journey: 'demo_class10' | 'demo_cse', targetRoute?: AppRoute) => void;
  startFreshOnboarding: () => void;
  completeOnboarding: (assessment: AssessmentProfile) => Promise<void>;
  updateAssessmentProfile: (updates: Partial<AssessmentProfile>) => void;
  runAiDiscovery: (overrideAssessment?: AssessmentProfile) => Promise<void>;
  selectCareer: (careerId: string) => void;
  viewCareerRoadmap: (careerId: string) => void;
  compareCareer: (careerId: string) => void;
  regenerateRoadmap: () => Promise<void>;
  toggleMilestoneStatus: (id: string) => void;
  regenerateLearningPlan: (focusTopic?: string) => Promise<void>;
  toggleDailyTask: (id: string) => void;
  toggleScheduleDay: (day: string) => void;
  toggleCodingChallenge: () => void;
  togglePracticalExercise: () => void;
  regenerateProjects: () => Promise<void>;
  toggleProjectStep: (projectId: string, stepId: string) => void;
  updateProjectStatus: (projectId: string, status: ProjectIdea['status']) => void;
  trackOpportunity: (
    opportunityId: string,
    status: TrackedOpportunity['status'],
    notes?: string
  ) => void;
  untrackOpportunity: (opportunityId: string) => void;
  toggleTodayAction: (id: string) => void;
  refreshTodayActions: () => Promise<void>;
  refreshAgentPlan: (userPrompt?: string) => Promise<void>;
  toggleAgentAction: (id: string) => void;
  chooseAgentCheckpoint: (option: string) => void;
  sendAgentChat: (message: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: (clearLocal?: boolean) => Promise<void>;
  resetWorkspaceToDemo: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function isValidWorkspaceShape(candidate: unknown): candidate is StudentWorkspaceState {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return false;
  const p = candidate as Record<string, unknown>;
  const assessment = p.assessment as Record<string, unknown> | undefined;
  const studio = p.learningStudio as Record<string, unknown> | undefined;
  const agentPlan = p.agentPlan as Record<string, unknown> | undefined;

  return (
    typeof p.profileId === 'string' &&
    typeof p.targetGoal === 'string' &&
    typeof p.learningStreak === 'number' &&
    Boolean(assessment && typeof assessment.educationLevel === 'string') &&
    Array.isArray(p.careerRecommendations) &&
    Array.isArray(p.roadmap) &&
    Array.isArray(p.projects) &&
    Array.isArray(p.trackedOpportunities) &&
    Array.isArray(p.todayActions) &&
    Array.isArray(p.agentChat) &&
    Boolean(
      studio &&
        Array.isArray(studio.skillGaps) &&
        studio.skillLevels &&
        Array.isArray(studio.dailyTasks) &&
        Array.isArray(studio.weeklySchedule) &&
        studio.quiz &&
        studio.codingChallenge &&
        studio.practicalExercise
    ) &&
    Boolean(agentPlan && agentPlan.nextBestAction && Array.isArray(agentPlan.weeklyActions))
  );
}

function loadInitialLocalWorkspace(): StudentWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (isValidWorkspaceShape(parsed)) {
        return parsed;
      }
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  } catch {
    // ignore corrupted local storage
  }
  return structuredClone(CLASS_10_DEMO_STATE);
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [workspace, setWorkspace] = useState<StudentWorkspaceState>(() =>
    loadInitialLocalWorkspace()
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [requireGoogleGate, setRequireGoogleGateState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTH_LOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'demo' | 'synced' | 'saving' | 'error'>('demo');
  const [aiConfigured, setAiConfigured] = useState<boolean>(true);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const [aiError, setAiErrorState] = useState<string | null>(null);
  const latestAiErrorRef = useRef<string | null>(null);
  const workspaceRef = useRef<StudentWorkspaceState>(workspace);
  const userRef = useRef<User | null>(user);
  const inFlightRequestsRef = useRef<Map<string, Promise<unknown>>>(new Map());
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  workspaceRef.current = workspace;
  userRef.current = user;

  const setAiError = (msg: string | null) => {
    latestAiErrorRef.current = msg;
    setAiErrorState(msg);
  };
  const [preferredCompareCareerId, setPreferredCompareCareerId] = useState<string | null>(null);
  const [recommendationMeta, setRecommendationMeta] = useState<RecommendationMeta>({
    source: 'demo',
    message: null,
    generatedAt: null,
  });

  const abortAllAiRequests = () => {
    for (const controller of abortControllersRef.current.values()) {
      controller.abort();
    }
    abortControllersRef.current.clear();
    inFlightRequestsRef.current.clear();
  };

  useEffect(() => {
    void testFirestoreConnection();
    const healthController = new AbortController();
    fetch('/api/health', { signal: healthController.signal })
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.aiConfigured === 'boolean') {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => {
        if (!healthController.signal.aborted) {
          setAiConfigured(false);
        }
      });
    return () => {
      healthController.abort();
      abortAllAiRequests();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      userRef.current = firebaseUser;
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setShowAuthModal(false);
        if (firebaseUser.emailVerified === false) {
          setSyncStatus('demo');
          setAiError(
            'Your Google account email is not marked verified yet. Cloud sync stays paused while local workspace mode remains active.'
          );
          return;
        }
        try {
          setSyncStatus('saving');
          const remote = await loadUserWorkspace(firebaseUser.uid);
          if (remote && isValidWorkspaceShape(remote)) {
            workspaceRef.current = remote;
            setWorkspace(remote);
            try {
              localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(remote));
            } catch {
              // ignore storage quota errors
            }
            setSyncStatus('synced');
          } else {
            await saveUserWorkspace(firebaseUser.uid, workspaceRef.current);
            setSyncStatus('synced');
          }
        } catch {
          setSyncStatus('error');
        }
      } else {
        setSyncStatus('demo');
      }
    });
    return () => unsubscribe();
  }, []);

  const setRequireGoogleGate = (val: boolean) => {
    setRequireGoogleGateState(val);
    try {
      localStorage.setItem(AUTH_LOCK_KEY, String(val));
    } catch {
      // ignore
    }
  };

  const persistWorkspace = (next: StudentWorkspaceState) => {
    workspaceRef.current = next;
    setWorkspace(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    const activeUser = userRef.current;
    if (activeUser && activeUser.emailVerified !== false) {
      setSyncStatus('saving');
      void saveUserWorkspace(activeUser.uid, next)
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }
  };

  const switchJourney = (
    journey: 'demo_class10' | 'demo_cse',
    targetRoute: AppRoute = 'dashboard'
  ) => {
    abortAllAiRequests();
    setAiLoading(null);
    const next =
      journey === 'demo_class10'
        ? structuredClone(CLASS_10_DEMO_STATE)
        : structuredClone(CSE_COLLEGE_DEMO_STATE);
    persistWorkspace(next);
    setAiError(null);
    setRecommendationMeta({
      source: 'demo',
      message: null,
      generatedAt: null,
    });
    setRoute(targetRoute);
  };

  const startFreshOnboarding = () => {
    abortAllAiRequests();
    setAiLoading(null);
    const blank = createBlankWorkspace(user?.displayName || 'Student');
    persistWorkspace(blank);
    setAiError(null);
    setRoute('onboarding');
  };

  const callAiEndpoint = async <T,>(
    endpoint: string,
    body: Record<string, unknown>,
    loadingKey: string
  ): Promise<T | null> => {
    const existingPromise = inFlightRequestsRef.current.get(loadingKey) as
      | Promise<T | null>
      | undefined;
    if (existingPromise) {
      return existingPromise;
    }

    const controller = new AbortController();
    abortControllersRef.current.set(loadingKey, controller);
    setAiLoading(loadingKey);
    setAiError(null);

    const requestPromise = (async (): Promise<T | null> => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (auth.currentUser) {
          try {
            const token = await auth.currentUser.getIdToken();
            headers.Authorization = `Bearer ${token}`;
          } catch {
            // proceed without token if refresh fails
          }
        }

        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        const rawText = await res.text();
        let data: Record<string, unknown> = {};
        const contentType = res.headers.get('content-type') || '';

        if (contentType.includes('application/json') || rawText.trim().startsWith('{')) {
          try {
            data = JSON.parse(rawText) as Record<string, unknown>;
          } catch (parseErr) {
            console.error(`[CareerSaathi Client] Failed to parse JSON from ${endpoint}:`, parseErr);
            setAiError(`Server returned malformed JSON (HTTP ${res.status}).`);
            return null;
          }
        } else {
          console.warn(
            `[CareerSaathi Client] ${endpoint} returned non-JSON response (${contentType || 'unknown'}, HTTP ${res.status})`
          );
          setAiError(
            `Live AI service is temporarily unavailable (HTTP ${res.status} proxy response).`
          );
          return null;
        }

        if (!res.ok) {
          const errMsg =
            typeof data?.error === 'string' && data.error.trim().length > 0
              ? data.error
              : `AI service returned HTTP ${res.status}.`;
          console.warn(`[CareerSaathi Client] ${endpoint} returned HTTP ${res.status}:`, errMsg);
          setAiError(errMsg);
          return null;
        }
        return data as T;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return null;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Network issue reaching CareerSaathi AI server.';
        console.error(`[CareerSaathi Client] Network error calling ${endpoint}:`, msg);
        setAiError(msg);
        return null;
      } finally {
        abortControllersRef.current.delete(loadingKey);
        inFlightRequestsRef.current.delete(loadingKey);
        setAiLoading((current) => (current === loadingKey ? null : current));
      }
    })();

    inFlightRequestsRef.current.set(loadingKey, requestPromise);
    return requestPromise;
  };

  const executeCareerDiscovery = async (
    baseWorkspace: StudentWorkspaceState,
    rawAssessment: AssessmentProfile
  ) => {
    const normalizedAssessment = normalizeAssessmentProfile(rawAssessment);
    const result = await callAiEndpoint<{
      source?: string;
      modelUsed?: string;
      recommendations?: CareerRecommendation[];
    }>('/api/ai/discover', { assessment: normalizedAssessment }, 'discovery');

    if (result && Array.isArray(result.recommendations) && result.recommendations.length > 0) {
      let normalizedRecs = result.recommendations.map((rec, idx) =>
        normalizeCareerRecommendation(rec, idx, false)
      );

      // Ensure at least 5 recommendations even if model returned fewer
      if (normalizedRecs.length < 5) {
        const existingTitles = new Set(normalizedRecs.map((r) => r.title.toLowerCase()));
        const extras = generateLocalFallbackRecommendations(normalizedAssessment).filter(
          (fb) => !existingTitles.has(fb.title.toLowerCase())
        );
        normalizedRecs = [...normalizedRecs, ...extras].slice(0, 6);
      }

      const top = normalizedRecs[0];
      const nextRoadmap =
        baseWorkspace.roadmap.length > 0
          ? baseWorkspace.roadmap
          : buildRoadmapFromCareer(top, normalizedAssessment);

      persistWorkspace({
        ...baseWorkspace,
        assessment: normalizedAssessment,
        careerRecommendations: normalizedRecs,
        selectedCareerId: top.id,
        targetGoal: top.title,
        roadmap: nextRoadmap,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      setAiError(null);
      setRecommendationMeta({
        source: 'gemini',
        modelUsed: result.modelUsed || 'gemini-4-hydrogen',
        message: `Generated ${normalizedRecs.length} personalized career recommendations with Gemini AI.`,
        generatedAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    // Fallback engine guarantees >= 5 tailored career recommendations whenever API is unavailable
    console.warn(
      '[CareerSaathi Discovery] Gemini API failed or returned empty recommendations — activating Local Fallback Engine.'
    );
    const fallbackRecs = generateLocalFallbackRecommendations(normalizedAssessment);
    const topFallback = fallbackRecs[0];
    const nextRoadmap =
      baseWorkspace.roadmap.length > 0
        ? baseWorkspace.roadmap
        : buildRoadmapFromCareer(topFallback, normalizedAssessment);

    persistWorkspace({
      ...baseWorkspace,
      assessment: normalizedAssessment,
      careerRecommendations: fallbackRecs,
      selectedCareerId: topFallback.id,
      targetGoal: topFallback.title,
      roadmap: nextRoadmap,
      lastAiSyncAt: 'Local Fallback Engine',
    });
    const reason = latestAiErrorRef.current || 'Gemini AI is currently experiencing high demand.';
    setAiError(null);
    setRecommendationMeta({
      source: 'fallback',
      message: `${reason} Displaying ${fallbackRecs.length} tailored Fallback Recommendations matched to your assessment.`,
      generatedAt: new Date().toLocaleTimeString(),
    });
  };

  const completeOnboarding = async (assessment: AssessmentProfile) => {
    const normalized = normalizeAssessmentProfile(assessment);
    const baseNext: StudentWorkspaceState = {
      ...workspace,
      journeyType: 'custom',
      onboardingComplete: true,
      assessment: normalized,
      targetGoal: normalized.ambitions.trim()
        ? normalized.ambitions.trim().slice(0, 120)
        : `${normalized.educationLevel} Career Exploration`,
    };
    persistWorkspace(baseNext);
    setRoute('discovery');
    await executeCareerDiscovery(baseNext, normalized);
  };

  const updateAssessmentProfile = (updates: Partial<AssessmentProfile>) => {
    persistWorkspace({
      ...workspace,
      assessment: {
        ...workspace.assessment,
        ...updates,
      },
    });
  };

  const runAiDiscovery = async (overrideAssessment?: AssessmentProfile) => {
    const targetAssessment = overrideAssessment
      ? normalizeAssessmentProfile(overrideAssessment)
      : normalizeAssessmentProfile(workspace.assessment);
    const baseNext: StudentWorkspaceState = {
      ...workspace,
      assessment: targetAssessment,
    };
    await executeCareerDiscovery(baseNext, targetAssessment);
  };

  const selectCareer = (careerId: string) => {
    const found = workspace.careerRecommendations.find((c) => c.id === careerId);
    if (!found) return;
    persistWorkspace({
      ...workspace,
      selectedCareerId: found.id,
      targetGoal: found.title,
    });
  };

  const viewCareerRoadmap = (careerId: string) => {
    const found = workspace.careerRecommendations.find((c) => c.id === careerId);
    if (found) {
      const nextRoadmap =
        workspace.journeyType === 'custom' ||
        workspace.roadmap.length === 0 ||
        workspace.selectedCareerId !== found.id
          ? buildRoadmapFromCareer(found, workspace.assessment)
          : workspace.roadmap;
      persistWorkspace({
        ...workspace,
        selectedCareerId: found.id,
        targetGoal: found.title,
        roadmap: nextRoadmap,
      });
    }
    setRoute('roadmap');
  };

  const compareCareer = (careerId: string) => {
    setPreferredCompareCareerId(careerId);
    setRoute('comparison');
  };

  const regenerateRoadmap = async () => {
    const snapshot = workspaceRef.current;
    const result = await callAiEndpoint<{ milestones: RoadmapMilestone[] }>(
      '/api/ai/roadmap',
      {
        targetGoal: snapshot.targetGoal,
        assessment: snapshot.assessment,
      },
      'roadmap'
    );
    const latest = workspaceRef.current;
    if (result?.milestones?.length) {
      persistWorkspace({
        ...latest,
        roadmap: result.milestones,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    const selected =
      latest.careerRecommendations.find((c) => c.id === latest.selectedCareerId) ||
      latest.careerRecommendations[0] ||
      normalizeCareerRecommendation({ title: latest.targetGoal }, 0, true);

    persistWorkspace({
      ...latest,
      roadmap: buildRoadmapFromCareer(selected, latest.assessment),
      lastAiSyncAt: 'Local Fallback Engine',
    });
  };

  const toggleMilestoneStatus = (id: string) => {
    const latest = workspaceRef.current;
    const order: RoadmapMilestone['status'][] = ['upcoming', 'in_progress', 'completed'];
    const nextRoadmap = latest.roadmap.map((m) => {
      if (m.id !== id) return m;
      const nextStatus = order[(order.indexOf(m.status) + 1) % order.length];
      return { ...m, status: nextStatus };
    });
    persistWorkspace({ ...latest, roadmap: nextRoadmap });
  };

  const regenerateLearningPlan = async (focusTopic?: string) => {
    const snapshot = workspaceRef.current;
    const result = await callAiEndpoint<LearningStudioState>(
      '/api/ai/learning-plan',
      {
        targetGoal: snapshot.targetGoal,
        assessment: snapshot.assessment,
        focusTopic,
      },
      'learning'
    );
    const latest = workspaceRef.current;
    if (result?.skillGaps) {
      persistWorkspace({
        ...latest,
        learningStudio: result,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    const fallbackStudio = buildLocalLearningPlan(
      latest.targetGoal,
      latest.assessment,
      focusTopic
    );
    persistWorkspace({
      ...latest,
      learningStudio: fallbackStudio,
      lastAiSyncAt: 'Local Fallback Engine',
    });
  };

  const toggleDailyTask = (id: string) => {
    const latest = workspaceRef.current;
    const tasks = latest.learningStudio.dailyTasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    const newlyCompleted = tasks.find((t) => t.id === id)?.completed;
    persistWorkspace({
      ...latest,
      learningStreak: newlyCompleted ? latest.learningStreak + 1 : latest.learningStreak,
      learningStudio: {
        ...latest.learningStudio,
        dailyTasks: tasks,
      },
    });
  };

  const toggleScheduleDay = (day: string) => {
    const latest = workspaceRef.current;
    const schedule = latest.learningStudio.weeklySchedule.map((s) =>
      s.day === day ? { ...s, completed: !s.completed } : s
    );
    persistWorkspace({
      ...latest,
      learningStudio: {
        ...latest.learningStudio,
        weeklySchedule: schedule,
      },
    });
  };

  const toggleCodingChallenge = () => {
    const latest = workspaceRef.current;
    persistWorkspace({
      ...latest,
      learningStudio: {
        ...latest.learningStudio,
        codingChallenge: {
          ...latest.learningStudio.codingChallenge,
          completed: !latest.learningStudio.codingChallenge.completed,
        },
      },
    });
  };

  const togglePracticalExercise = () => {
    const latest = workspaceRef.current;
    persistWorkspace({
      ...latest,
      learningStudio: {
        ...latest.learningStudio,
        practicalExercise: {
          ...latest.learningStudio.practicalExercise,
          completed: !latest.learningStudio.practicalExercise.completed,
        },
      },
    });
  };

  const regenerateProjects = async () => {
    const snapshot = workspaceRef.current;
    const result = await callAiEndpoint<{ projects: ProjectIdea[] }>(
      '/api/ai/projects',
      {
        targetGoal: snapshot.targetGoal,
        assessment: snapshot.assessment,
      },
      'projects'
    );
    const latest = workspaceRef.current;
    if (result?.projects?.length) {
      persistWorkspace({
        ...latest,
        projects: result.projects,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    const fallbackProjects = buildLocalProjects(latest.targetGoal, latest.assessment);
    persistWorkspace({
      ...latest,
      projects: fallbackProjects,
      lastAiSyncAt: 'Local Fallback Engine',
    });
  };

  const toggleProjectStep = (projectId: string, stepId: string) => {
    const latest = workspaceRef.current;
    const nextProjects = latest.projects.map((p) => {
      if (p.id !== projectId) return p;
      const steps = p.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s));
      const doneCount = steps.filter((s) => s.done).length;
      const status: ProjectIdea['status'] =
        doneCount === 0
          ? 'not_started'
          : doneCount === steps.length
            ? 'completed'
            : 'in_progress';
      return { ...p, steps, status };
    });
    persistWorkspace({ ...latest, projects: nextProjects });
  };

  const updateProjectStatus = (projectId: string, status: ProjectIdea['status']) => {
    const latest = workspaceRef.current;
    const nextProjects = latest.projects.map((p) =>
      p.id === projectId ? { ...p, status } : p
    );
    persistWorkspace({ ...latest, projects: nextProjects });
  };

  const trackOpportunity = (
    opportunityId: string,
    status: TrackedOpportunity['status'],
    notes?: string
  ) => {
    const latest = workspaceRef.current;
    const existing = latest.trackedOpportunities.find(
      (t) => t.opportunityId === opportunityId
    );
    const now = new Date().toISOString().slice(0, 10);
    const nextTracked = existing
      ? latest.trackedOpportunities.map((t) =>
          t.opportunityId === opportunityId
            ? { ...t, status, notes: notes !== undefined ? notes : t.notes, updatedAt: now }
            : t
        )
      : [
          ...latest.trackedOpportunities,
          { opportunityId, status, notes: notes || '', updatedAt: now },
        ];
    persistWorkspace({ ...latest, trackedOpportunities: nextTracked });
  };

  const untrackOpportunity = (opportunityId: string) => {
    const latest = workspaceRef.current;
    persistWorkspace({
      ...latest,
      trackedOpportunities: latest.trackedOpportunities.filter(
        (t) => t.opportunityId !== opportunityId
      ),
    });
  };

  const buildStateSummary = () => buildAgentStateSummary(workspaceRef.current);

  const toggleTodayAction = (id: string) => {
    const nextActions = workspace.todayActions.map((a) =>
      a.id === id ? { ...a, completed: !a.completed } : a
    );
    const completedNow = nextActions.find((a) => a.id === id)?.completed;
    persistWorkspace({
      ...workspace,
      learningStreak: completedNow ? workspace.learningStreak + 1 : workspace.learningStreak,
      todayActions: nextActions,
    });
  };

  const refreshTodayActions = async () => {
    const result = await callAiEndpoint<{ todayActions: TodayAction[] }>(
      '/api/ai/today-actions',
      { stateSummary: buildStateSummary() },
      'today'
    );
    const latest = workspaceRef.current;
    if (result?.todayActions?.length) {
      persistWorkspace({
        ...latest,
        todayActions: result.todayActions.slice(0, 3),
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    persistWorkspace({
      ...latest,
      todayActions: buildLocalTodayActions(latest),
      lastAiSyncAt: 'Local Fallback Engine',
    });
  };

  const refreshAgentPlan = async (userPrompt?: string) => {
    const result = await callAiEndpoint<{ agentPlan: CareerAgentPlan }>(
      '/api/ai/agent-plan',
      { stateSummary: buildStateSummary(), userPrompt },
      'agent'
    );
    const latest = workspaceRef.current;
    if (result?.agentPlan) {
      persistWorkspace({
        ...latest,
        agentPlan: result.agentPlan,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
      return;
    }

    persistWorkspace({
      ...latest,
      agentPlan: buildLocalAgentPlan(latest, userPrompt),
      lastAiSyncAt: 'Local Fallback Engine',
    });
  };

  const toggleAgentAction = (id: string) => {
    const latest = workspaceRef.current;
    const nextActions = latest.agentPlan.weeklyActions.map((a) =>
      a.id === id ? { ...a, completed: !a.completed } : a
    );
    persistWorkspace({
      ...latest,
      agentPlan: {
        ...latest.agentPlan,
        weeklyActions: nextActions,
      },
    });
  };

  const chooseAgentCheckpoint = (option: string) => {
    const latest = workspaceRef.current;
    persistWorkspace({
      ...latest,
      agentPlan: {
        ...latest.agentPlan,
        decisionCheckpoint: {
          ...latest.agentPlan.decisionCheckpoint,
          selectedOption: option,
        },
      },
    });
  };

  const sendAgentChat = async (message: string) => {
    const clean = message.trim();
    if (!clean) return;
    const userMsg: AgentChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const initialLatest = workspaceRef.current;
    persistWorkspace({ ...initialLatest, agentChat: [...initialLatest.agentChat, userMsg] });

    if (aiConfigured) {
      const result = await callAiEndpoint<{ reply: string; suggestedNext: string }>(
        '/api/ai/agent-chat',
        { stateSummary: buildStateSummary(), message: clean },
        'chat'
      );
      if (result?.reply) {
        const current = workspaceRef.current;
        const aiMsg: AgentChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          suggestedNext: result.suggestedNext,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        persistWorkspace({ ...current, agentChat: [...current.agentChat, aiMsg] });
        return;
      }
    }

    const current = workspaceRef.current;
    const fallback = buildLocalAgentChatReply(current, clean);
    const fallbackMsg: AgentChatMessage = {
      id: `msg-a-${Date.now()}`,
      role: 'assistant',
      content: fallback.reply,
      suggestedNext: fallback.suggestedNext,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    persistWorkspace({ ...current, agentChat: [...current.agentChat, fallbackMsg] });
  };

  const signInWithGoogle = async () => {
    setAiError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    }
  };

  const signOutUser = async (clearLocal = false) => {
    await signOutFirebase();
    setSyncStatus('demo');
    if (clearLocal) {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
      setWorkspace(structuredClone(CLASS_10_DEMO_STATE));
    }
  };

  const resetWorkspaceToDemo = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    persistWorkspace(structuredClone(CLASS_10_DEMO_STATE));
  };

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      route,
      setRoute,
      workspace,
      user,
      authReady,
      requireGoogleGate,
      setRequireGoogleGate,
      showAuthModal,
      setShowAuthModal,
      syncStatus,
      aiConfigured,
      aiLoading,
      aiError,
      recommendationMeta,
      preferredCompareCareerId,
      setPreferredCompareCareerId,
      clearAiError: () => setAiError(null),
      switchJourney,
      startFreshOnboarding,
      completeOnboarding,
      updateAssessmentProfile,
      runAiDiscovery,
      selectCareer,
      viewCareerRoadmap,
      compareCareer,
      regenerateRoadmap,
      toggleMilestoneStatus,
      regenerateLearningPlan,
      toggleDailyTask,
      toggleScheduleDay,
      toggleCodingChallenge,
      togglePracticalExercise,
      regenerateProjects,
      toggleProjectStep,
      updateProjectStatus,
      trackOpportunity,
      untrackOpportunity,
      toggleTodayAction,
      refreshTodayActions,
      refreshAgentPlan,
      toggleAgentAction,
      chooseAgentCheckpoint,
      sendAgentChat,
      signInWithGoogle,
      signOutUser,
      resetWorkspaceToDemo,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      route,
      workspace,
      user,
      authReady,
      requireGoogleGate,
      showAuthModal,
      syncStatus,
      aiConfigured,
      aiLoading,
      aiError,
      recommendationMeta,
      preferredCompareCareerId,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  loadUserWorkspace,
  saveUserWorkspace,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  CLASS_10_DEMO_STATE,
  CSE_COLLEGE_DEMO_STATE,
  createBlankWorkspace,
} from '../data/demoJourneys';
import {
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

function loadInitialLocalWorkspace(): StudentWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudentWorkspaceState;
      if (
        parsed &&
        parsed.assessment &&
        Array.isArray(parsed.roadmap) &&
        Array.isArray(parsed.todayActions) &&
        parsed.learningStudio?.skillLevels
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return CLASS_10_DEMO_STATE;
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
  const latestAiErrorRef = React.useRef<string | null>(null);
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

  useEffect(() => {
    void testFirestoreConnection();
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (typeof data?.aiConfigured === 'boolean') {
          setAiConfigured(data.aiConfigured);
        }
      })
      .catch(() => setAiConfigured(false));
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setShowAuthModal(false);
        try {
          setSyncStatus('saving');
          const remote = await loadUserWorkspace(firebaseUser.uid);
          if (remote && Array.isArray(remote.todayActions)) {
            setWorkspace(remote);
            setSyncStatus('synced');
          } else {
            await saveUserWorkspace(firebaseUser.uid, workspace);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    setWorkspace(next);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
    if (user) {
      setSyncStatus('saving');
      void saveUserWorkspace(user.uid, next)
        .then(() => setSyncStatus('synced'))
        .catch(() => setSyncStatus('error'));
    }
  };

  const switchJourney = (
    journey: 'demo_class10' | 'demo_cse',
    targetRoute: AppRoute = 'dashboard'
  ) => {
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
    setAiLoading(loadingKey);
    setAiError(null);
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
      const msg =
        err instanceof Error
          ? err.message
          : 'Network issue reaching CareerSaathi AI server.';
      console.error(`[CareerSaathi Client] Network error calling ${endpoint}:`, msg);
      setAiError(msg);
      return null;
    } finally {
      setAiLoading(null);
    }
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
    const result = await callAiEndpoint<{ milestones: RoadmapMilestone[] }>(
      '/api/ai/roadmap',
      {
        targetGoal: workspace.targetGoal,
        assessment: workspace.assessment,
      },
      'roadmap'
    );
    if (result?.milestones?.length) {
      persistWorkspace({
        ...workspace,
        roadmap: result.milestones,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const toggleMilestoneStatus = (id: string) => {
    const order: RoadmapMilestone['status'][] = ['upcoming', 'in_progress', 'completed'];
    const nextRoadmap = workspace.roadmap.map((m) => {
      if (m.id !== id) return m;
      const nextStatus = order[(order.indexOf(m.status) + 1) % order.length];
      return { ...m, status: nextStatus };
    });
    persistWorkspace({ ...workspace, roadmap: nextRoadmap });
  };

  const regenerateLearningPlan = async (focusTopic?: string) => {
    const result = await callAiEndpoint<LearningStudioState>(
      '/api/ai/learning-plan',
      {
        targetGoal: workspace.targetGoal,
        assessment: workspace.assessment,
        focusTopic,
      },
      'learning'
    );
    if (result?.skillGaps) {
      persistWorkspace({
        ...workspace,
        learningStudio: result,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const toggleDailyTask = (id: string) => {
    const tasks = workspace.learningStudio.dailyTasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    const newlyCompleted = tasks.find((t) => t.id === id)?.completed;
    persistWorkspace({
      ...workspace,
      learningStreak: newlyCompleted ? workspace.learningStreak + 1 : workspace.learningStreak,
      learningStudio: {
        ...workspace.learningStudio,
        dailyTasks: tasks,
      },
    });
  };

  const toggleScheduleDay = (day: string) => {
    const schedule = workspace.learningStudio.weeklySchedule.map((s) =>
      s.day === day ? { ...s, completed: !s.completed } : s
    );
    persistWorkspace({
      ...workspace,
      learningStudio: {
        ...workspace.learningStudio,
        weeklySchedule: schedule,
      },
    });
  };

  const toggleCodingChallenge = () => {
    persistWorkspace({
      ...workspace,
      learningStudio: {
        ...workspace.learningStudio,
        codingChallenge: {
          ...workspace.learningStudio.codingChallenge,
          completed: !workspace.learningStudio.codingChallenge.completed,
        },
      },
    });
  };

  const togglePracticalExercise = () => {
    persistWorkspace({
      ...workspace,
      learningStudio: {
        ...workspace.learningStudio,
        practicalExercise: {
          ...workspace.learningStudio.practicalExercise,
          completed: !workspace.learningStudio.practicalExercise.completed,
        },
      },
    });
  };

  const regenerateProjects = async () => {
    const result = await callAiEndpoint<{ projects: ProjectIdea[] }>(
      '/api/ai/projects',
      {
        targetGoal: workspace.targetGoal,
        assessment: workspace.assessment,
      },
      'projects'
    );
    if (result?.projects?.length) {
      persistWorkspace({
        ...workspace,
        projects: result.projects,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const toggleProjectStep = (projectId: string, stepId: string) => {
    const nextProjects = workspace.projects.map((p) => {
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
    persistWorkspace({ ...workspace, projects: nextProjects });
  };

  const updateProjectStatus = (projectId: string, status: ProjectIdea['status']) => {
    const nextProjects = workspace.projects.map((p) =>
      p.id === projectId ? { ...p, status } : p
    );
    persistWorkspace({ ...workspace, projects: nextProjects });
  };

  const trackOpportunity = (
    opportunityId: string,
    status: TrackedOpportunity['status'],
    notes?: string
  ) => {
    const existing = workspace.trackedOpportunities.find(
      (t) => t.opportunityId === opportunityId
    );
    const now = new Date().toISOString().slice(0, 10);
    const nextTracked = existing
      ? workspace.trackedOpportunities.map((t) =>
          t.opportunityId === opportunityId
            ? { ...t, status, notes: notes !== undefined ? notes : t.notes, updatedAt: now }
            : t
        )
      : [
          ...workspace.trackedOpportunities,
          { opportunityId, status, notes: notes || '', updatedAt: now },
        ];
    persistWorkspace({ ...workspace, trackedOpportunities: nextTracked });
  };

  const untrackOpportunity = (opportunityId: string) => {
    persistWorkspace({
      ...workspace,
      trackedOpportunities: workspace.trackedOpportunities.filter(
        (t) => t.opportunityId !== opportunityId
      ),
    });
  };

  const buildStateSummary = () => ({
    displayName: workspace.assessment.displayName,
    educationLevel: workspace.assessment.educationLevel,
    streamOrBranch: workspace.assessment.streamOrBranch,
    targetGoal: workspace.targetGoal,
    hoursPerWeek: workspace.assessment.hoursPerWeek,
    constraints: workspace.assessment.constraints,
    currentSkills: workspace.assessment.currentSkills,
    roadmapCompleted: workspace.roadmap.filter((m) => m.status === 'completed').length,
    roadmapTotal: workspace.roadmap.length,
    highPrioritySkillGaps: workspace.learningStudio.skillGaps
      .filter((g) => g.priority === 'High')
      .map((g) => g.skill),
    projectsInProgress: workspace.projects
      .filter((p) => p.status === 'in_progress')
      .map((p) => p.title),
    trackedOpportunitiesCount: workspace.trackedOpportunities.length,
  });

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
    if (result?.todayActions?.length) {
      persistWorkspace({
        ...workspace,
        todayActions: result.todayActions.slice(0, 3),
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const refreshAgentPlan = async (userPrompt?: string) => {
    const result = await callAiEndpoint<{ agentPlan: CareerAgentPlan }>(
      '/api/ai/agent-plan',
      { stateSummary: buildStateSummary(), userPrompt },
      'agent'
    );
    if (result?.agentPlan) {
      persistWorkspace({
        ...workspace,
        agentPlan: result.agentPlan,
        lastAiSyncAt: new Date().toLocaleTimeString(),
      });
    }
  };

  const toggleAgentAction = (id: string) => {
    const nextActions = workspace.agentPlan.weeklyActions.map((a) =>
      a.id === id ? { ...a, completed: !a.completed } : a
    );
    persistWorkspace({
      ...workspace,
      agentPlan: {
        ...workspace.agentPlan,
        weeklyActions: nextActions,
      },
    });
  };

  const chooseAgentCheckpoint = (option: string) => {
    persistWorkspace({
      ...workspace,
      agentPlan: {
        ...workspace.agentPlan,
        decisionCheckpoint: {
          ...workspace.agentPlan.decisionCheckpoint,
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
    const withUser = [...workspace.agentChat, userMsg];
    persistWorkspace({ ...workspace, agentChat: withUser });

    if (aiConfigured) {
      const result = await callAiEndpoint<{ reply: string; suggestedNext: string }>(
        '/api/ai/agent-chat',
        { stateSummary: buildStateSummary(), message: clean },
        'chat'
      );
      if (result?.reply) {
        const aiMsg: AgentChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          content: result.reply,
          suggestedNext: result.suggestedNext,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        persistWorkspace({ ...workspace, agentChat: [...withUser, aiMsg] });
      }
    } else {
      const fallbackMsg: AgentChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: `Based on your active goal (${workspace.targetGoal}) and ${workspace.assessment.hoursPerWeek} hrs/week plan, focus on your top uncompleted priority: "${workspace.agentPlan.nextBestAction.title}". You currently have ${workspace.roadmap.filter((m) => m.status === 'completed').length}/${workspace.roadmap.length} roadmap milestones completed.`,
        suggestedNext: workspace.agentPlan.nextBestAction.title,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      persistWorkspace({ ...workspace, agentChat: [...withUser, fallbackMsg] });
    }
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

import type { AppRoute, StudentWorkspaceState } from '../types/career';

export const MODULE_TO_ROUTE: Record<
  'Roadmap' | 'Learning' | 'Projects' | 'Opportunities',
  AppRoute
> = {
  Roadmap: 'roadmap',
  Learning: 'learning',
  Projects: 'projects',
  Opportunities: 'opportunities',
};

const SAFE_PROTOCOLS = new Set(['https:', 'http:']);

/**
 * Allows only valid http/https URLs for external links to block javascript:/data: injection.
 */
export function sanitizeExternalUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface PhaseReadiness {
  phase: 'Immediate (0–3 Months)' | 'Short-Term (3–9 Months)' | 'Long-Term (9–24 Months)';
  done: number;
  total: number;
  pct: number;
}

export interface WorkspaceReadinessMetrics {
  completedMilestones: number;
  totalMilestones: number;
  roadmapPct: number;
  activeProjects: number;
  completedProjects: number;
  projectStepsDone: number;
  projectStepsTotal: number;
  projectPct: number;
  dailyDone: number;
  dailyTotal: number;
  dailyPct: number;
  avgSkillReadiness: number;
  overallReadiness: number;
  phaseBreakdown: PhaseReadiness[];
}

const ROADMAP_PHASES: PhaseReadiness['phase'][] = [
  'Immediate (0–3 Months)',
  'Short-Term (3–9 Months)',
  'Long-Term (9–24 Months)',
];

/**
 * Pure, division-by-zero-safe readiness rollup shared between Dashboard and Progress Analytics.
 */
export function computeReadinessMetrics(
  workspace: StudentWorkspaceState
): WorkspaceReadinessMetrics {
  const roadmap = Array.isArray(workspace.roadmap) ? workspace.roadmap : [];
  const projects = Array.isArray(workspace.projects) ? workspace.projects : [];
  const dailyTasks = Array.isArray(workspace.learningStudio?.dailyTasks)
    ? workspace.learningStudio.dailyTasks
    : [];
  const skillGaps = Array.isArray(workspace.learningStudio?.skillGaps)
    ? workspace.learningStudio.skillGaps
    : [];

  const completedMilestones = roadmap.filter((m) => m.status === 'completed').length;
  const totalMilestones = roadmap.length;
  const roadmapPct = totalMilestones
    ? Math.round((completedMilestones / totalMilestones) * 100)
    : 0;

  const activeProjects = projects.filter((p) => p.status === 'in_progress').length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;

  const projectStepsDone = projects.reduce(
    (acc, p) => acc + (Array.isArray(p.steps) ? p.steps.filter((s) => s.done).length : 0),
    0
  );
  const projectStepsTotal = projects.reduce(
    (acc, p) => acc + (Array.isArray(p.steps) ? p.steps.length : 0),
    0
  );
  const projectPct = projectStepsTotal
    ? Math.round((projectStepsDone / projectStepsTotal) * 100)
    : 0;

  const dailyDone = dailyTasks.filter((t) => t.completed).length;
  const dailyTotal = dailyTasks.length;
  const dailyPct = dailyTotal ? Math.round((dailyDone / dailyTotal) * 100) : 0;

  const avgSkillReadiness = skillGaps.length
    ? Math.round(
        skillGaps.reduce(
          (acc, g) =>
            acc +
            Math.max(0, Math.min(100, (g.currentLevel / Math.max(1, g.targetLevel)) * 100)),
          0
        ) / skillGaps.length
      )
    : 0;

  const overallReadiness = Math.round(
    (roadmapPct + projectPct + avgSkillReadiness + dailyPct) / 4
  );

  const phaseBreakdown: PhaseReadiness[] = ROADMAP_PHASES.map((phase) => {
    const items = roadmap.filter((m) => m.phase === phase);
    const done = items.filter((m) => m.status === 'completed').length;
    return {
      phase,
      done,
      total: items.length,
      pct: items.length ? Math.round((done / items.length) * 100) : 0,
    };
  });

  return {
    completedMilestones,
    totalMilestones,
    roadmapPct,
    activeProjects,
    completedProjects,
    projectStepsDone,
    projectStepsTotal,
    projectPct,
    dailyDone,
    dailyTotal,
    dailyPct,
    avgSkillReadiness,
    overallReadiness,
    phaseBreakdown,
  };
}

export function buildAgentStateSummary(workspace: StudentWorkspaceState) {
  return {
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
  };
}

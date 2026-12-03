import React, { useMemo } from 'react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  Flame,
  FolderGit2,
  Loader2,
  Map,
  RefreshCw,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../data/demoJourneys';
import { computeReadinessMetrics, MODULE_TO_ROUTE } from '../lib/careerUtils';

export function DashboardPage() {
  const {
    workspace,
    setRoute,
    toggleAgentAction,
    toggleTodayAction,
    refreshTodayActions,
    aiLoading,
  } = useWorkspace();

  const {
    completedMilestones,
    roadmapPct,
    activeProjects,
    completedProjects,
    projectPct,
  } = useMemo(() => computeReadinessMetrics(workspace), [workspace]);

  const nextAction = workspace.agentPlan.nextBestAction;

  const upcomingMilestones = useMemo(
    () => workspace.roadmap.filter((m) => m.status !== 'completed').slice(0, 3),
    [workspace.roadmap]
  );

  const savedOpps = useMemo(
    () =>
      workspace.trackedOpportunities
        .map((tracked) => ({
          tracked,
          item: SAMPLE_OPPORTUNITIES.find((o) => o.id === tracked.opportunityId),
        }))
        .filter((entry) => entry.item),
    [workspace.trackedOpportunities]
  );

  return (
    <div className="space-y-6">
      {/* Personalized Greeting & Active Goal Header */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300">
            <span>{workspace.assessment.educationLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{workspace.assessment.streamOrBranch || 'Exploring Pathways'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {workspace.assessment.hoursPerWeek} hrs/week plan
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">
            Welcome back, {workspace.assessment.displayName}
          </h2>
          <p className="text-sm text-slate-300">
            Selected Career Goal:{' '}
            <span className="text-white font-medium">{workspace.targetGoal}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRoute('comparison')}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            Compare Careers
          </button>
          <button
            type="button"
            onClick={() => setRoute('progress')}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            Readiness Analytics
          </button>
          <button
            type="button"
            onClick={() => setRoute('agent')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
          >
            <Bot className="w-4 h-4" />
            <span>AI Career Agent</span>
          </button>
        </div>
      </section>

      {/* UNIQUE FEATURE: What Should I Do Today? (3 Prioritized Daily Actions) */}
      <section className="bg-[#0D1528] border border-cyan-500/30 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-cyan-400">Daily Recommendation Engine</p>
            <h3 className="text-lg sm:text-xl font-bold text-white">
              What Should I Do Today?
            </h3>
          </div>
          <button
            type="button"
            onClick={refreshTodayActions}
            disabled={aiLoading === 'today'}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-cyan-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap self-start"
          >
            {aiLoading === 'today' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Generate Fresh 3 Tasks</span>
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {workspace.todayActions.map((task) => (
            <div
              key={task.id}
              className={`bg-[#070D1D] border rounded-lg p-4 flex flex-col justify-between space-y-3 transition-colors ${
                task.completed ? 'border-emerald-500/40 opacity-80' : 'border-slate-800'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-cyan-400 font-semibold">
                    Priority {task.priority}
                  </span>
                  <span className="text-slate-400 font-mono tabular-nums">
                    {task.estimatedTime}
                  </span>
                </div>
                <p
                  className={`text-sm font-semibold leading-snug ${
                    task.completed ? 'line-through text-slate-400' : 'text-white'
                  }`}
                >
                  {task.title}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">{task.whyItMatters}</p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setRoute(MODULE_TO_ROUTE[task.module])}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
                >
                  Open {task.module}
                </button>
                <button
                  type="button"
                  aria-pressed={task.completed}
                  aria-label={`Mark today action "${task.title}" as ${task.completed ? 'incomplete' : 'complete'}`}
                  onClick={() => toggleTodayAction(task.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${
                    task.completed
                      ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#0D1528] border-slate-700 text-slate-200 hover:border-blue-500'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{task.completed ? 'Done' : 'Complete'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4 KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Roadmap Progress</span>
            <Map className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">{roadmapPct}%</div>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {completedMilestones} / {workspace.roadmap.length} milestones done
          </p>
        </div>

        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Learning Streak</span>
            <Flame className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-300">
            {workspace.learningStreak} days
          </div>
          <p className="text-xs text-slate-400">Grows as you complete daily steps</p>
        </div>

        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Project Progress</span>
            <FolderGit2 className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">{projectPct}%</div>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {activeProjects} active · {completedProjects} shipped
          </p>
        </div>

        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tracked Opportunities</span>
            <Briefcase className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">
            {workspace.trackedOpportunities.length}
          </div>
          <p className="text-xs text-slate-400">Saved & applied programs</p>
        </div>
      </section>

      {/* AI Recommended Next Step */}
      <section className="bg-gradient-to-r from-[#0E1B38] to-[#0D1528] border border-blue-500/30 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
            <span>AI Recommended Next Step</span>
            <span aria-hidden="true">·</span>
            <span>{nextAction.module}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{nextAction.estimatedTime}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-white">{nextAction.title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{nextAction.whyItMatters}</p>
        </div>
        <button
          type="button"
          onClick={() => setRoute(MODULE_TO_ROUTE[nextAction.module])}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <span>Go to {nextAction.module}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Two-Column Main Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* Skills Progress */}
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">Skills Progress</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Current proficiency vs target readiness for {workspace.targetGoal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('learning')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Learning Studio
              </button>
            </div>

            <div className="space-y-4 pt-1">
              {workspace.learningStudio.skillGaps.map((gap) => (
                <div key={gap.skill} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">{gap.skill}</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {gap.currentLevel}% / {gap.targetLevel}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${gap.skill} readiness`}
                    aria-valuenow={gap.currentLevel}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="relative h-2.5 bg-[#070D1D] rounded-full overflow-hidden border border-slate-800/80"
                  >
                    <div
                      className="absolute top-0 left-0 h-full bg-slate-700/60 rounded-full"
                      style={{ width: `${gap.targetLevel}%` }}
                    />
                    <div
                      className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full transition-all duration-300"
                      style={{ width: `${gap.currentLevel}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Weekly Action Plan */}
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {workspace.agentPlan.weekLabel}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {workspace.agentPlan.focusTheme}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoute('agent')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Open Agent
              </button>
            </div>

            <div className="divide-y divide-slate-800/80">
              {workspace.agentPlan.weeklyActions.map((item) => (
                <div key={item.id} className="py-3 flex items-start gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.completed}
                    onClick={() => toggleAgentAction(item.id)}
                    aria-label={`Toggle ${item.action}`}
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      item.completed
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#070D1D] border-slate-600 hover:border-blue-400'
                    }`}
                  >
                    {item.completed && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="text-cyan-300 font-medium">{item.day}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.module}</span>
                    </div>
                    <p
                      className={`text-sm mt-0.5 ${
                        item.completed ? 'line-through text-slate-400' : 'text-slate-100'
                      }`}
                    >
                      {item.action}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Upcoming Milestones + Saved Opportunities & Deadlines */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Roadmap Timeline</h3>
              <button
                type="button"
                onClick={() => setRoute('roadmap')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Full Roadmap
              </button>
            </div>

            {upcomingMilestones.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <Compass className="w-6 h-6 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-400">
                  All current milestones completed or none generated yet.
                </p>
                <button
                  type="button"
                  onClick={() => setRoute('roadmap')}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300"
                >
                  Open Roadmap Builder
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {upcomingMilestones.map((m) => (
                  <div key={m.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-cyan-300">{m.phase}</span>
                      <span className="font-mono tabular-nums text-slate-400">{m.timeline}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-100">{m.title}</p>
                    <p className="text-xs text-slate-400 line-clamp-2">{m.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                Saved Opportunities & Deadlines
              </h3>
              <button
                type="button"
                onClick={() => setRoute('opportunities')}
                className="text-xs font-medium text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
              >
                Explore Hub
              </button>
            </div>

            {savedOpps.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <Briefcase className="w-6 h-6 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-400">No opportunities tracked yet.</p>
                <button
                  type="button"
                  onClick={() => setRoute('opportunities')}
                  className="text-xs font-medium text-blue-400 hover:text-blue-300"
                >
                  Browse Hackathons & Internships
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {savedOpps.map(({ tracked, item }) =>
                  item ? (
                    <div key={item.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">{item.type}</span>
                        <span className="capitalize font-medium text-emerald-400">
                          {tracked.status}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-100">{item.title}</p>
                      <p className="text-xs text-slate-400">{item.deadline}</p>
                    </div>
                  ) : null
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

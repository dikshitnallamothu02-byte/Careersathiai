import React, { useMemo, useState } from 'react';
import { CheckCircle2, Circle, Clock, Loader2, Map, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { RoadmapMilestone } from '../types/career';

const PHASES: Array<'All' | RoadmapMilestone['phase']> = [
  'All',
  'Immediate (0–3 Months)',
  'Short-Term (3–9 Months)',
  'Long-Term (9–24 Months)',
];

export function RoadmapPage() {
  const { workspace, regenerateRoadmap, toggleMilestoneStatus, aiLoading } = useWorkspace();
  const [phaseFilter, setPhaseFilter] = useState<'All' | RoadmapMilestone['phase']>('All');

  const completed = useMemo(
    () => workspace.roadmap.filter((m) => m.status === 'completed').length,
    [workspace.roadmap]
  );
  const pct = workspace.roadmap.length
    ? Math.round((completed / workspace.roadmap.length) * 100)
    : 0;

  const visible = useMemo(
    () =>
      phaseFilter === 'All'
        ? workspace.roadmap
        : workspace.roadmap.filter((m) => m.phase === phaseFilter),
    [workspace.roadmap, phaseFilter]
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <span>Target Goal</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{pct}% completed</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">{workspace.targetGoal}</h2>
          <div
            role="progressbar"
            aria-label="Roadmap milestone completion"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full max-w-md h-2 bg-[#070D1D] rounded-full overflow-hidden border border-slate-800"
          >
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={regenerateRoadmap}
          disabled={aiLoading === 'roadmap'}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {aiLoading === 'roadmap' ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Regenerate Roadmap with AI</span>
        </button>
      </section>

      {/* Phase Filter */}
      <div
        role="tablist"
        aria-label="Filter roadmap by phase"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg w-fit"
      >
        {PHASES.map((phase) => (
          <button
            key={phase}
            type="button"
            role="tab"
            aria-selected={phaseFilter === phase}
            onClick={() => setPhaseFilter(phase)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              phaseFilter === phase ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {phase}
          </button>
        ))}
      </div>

      {/* Milestones List */}
      {visible.length === 0 ? (
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
          <Map className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-lg font-semibold text-white">No milestones in this view</h3>
          <p className="text-sm text-slate-400">
            Generate a personalized roadmap with Gemini AI or switch phase filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((milestone, idx) => {
            const statusLabel =
              milestone.status === 'completed'
                ? 'Completed'
                : milestone.status === 'in_progress'
                  ? 'In Progress'
                  : 'Upcoming';

            return (
              <div
                key={milestone.id}
                className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono tabular-nums text-cyan-400">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="text-slate-300">{milestone.phase}</span>
                    {milestone.milestoneType && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-violet-300 font-medium">{milestone.milestoneType}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-400">
                      {milestone.timeline}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-white">{milestone.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{milestone.description}</p>

                  <div className="grid sm:grid-cols-2 gap-4 pt-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-300">Prerequisites: </span>
                      <span className="text-slate-400">
                        {milestone.prerequisites.join(' · ') || 'None'}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-300">Key Deliverables: </span>
                      <span className="text-slate-400">{milestone.deliverables.join(' · ')}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={`${milestone.title} status: ${statusLabel}. Click to advance status`}
                  onClick={() => toggleMilestoneStatus(milestone.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 self-start ${
                    milestone.status === 'completed'
                      ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-300'
                      : milestone.status === 'in_progress'
                        ? 'bg-blue-600/15 border-blue-500/40 text-cyan-300'
                        : 'bg-[#070D1D] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {milestone.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : milestone.status === 'in_progress' ? (
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Circle className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{statusLabel}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

import React, { useMemo, useState } from 'react';
import { CheckCircle2, FolderGit2, GitBranch, Loader2, RefreshCw } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { ProjectIdea } from '../types/career';

export function ProjectLabPage() {
  const {
    workspace,
    regenerateProjects,
    toggleProjectStep,
    updateProjectStatus,
    aiLoading,
  } = useWorkspace();

  const [levelFilter, setLevelFilter] = useState<'All' | ProjectIdea['level']>('All');

  const filtered = useMemo(
    () =>
      levelFilter === 'All'
        ? workspace.projects
        : workspace.projects.filter((p) => p.level === levelFilter),
    [workspace.projects, levelFilter]
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold text-white">AI Project Builder</h2>
          <p className="text-sm text-slate-300">
            Beginner-to-advanced projects matched to{' '}
            <span className="text-white font-medium">{workspace.targetGoal}</span>, complete with
            problem statements, learning objectives, build steps, and GitHub publishing guidance.
          </p>
        </div>

        <button
          type="button"
          onClick={regenerateProjects}
          disabled={aiLoading === 'projects'}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          {aiLoading === 'projects' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>Recommend Projects with AI</span>
        </button>
      </section>

      {/* Level Filter */}
      <div
        role="tablist"
        aria-label="Filter projects by difficulty level"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg w-fit"
      >
        {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
          <button
            key={lvl}
            type="button"
            role="tab"
            aria-selected={levelFilter === lvl}
            onClick={() => setLevelFilter(lvl)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              levelFilter === lvl ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {lvl}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
          <FolderGit2 className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-lg font-semibold text-white">No projects match this difficulty</h3>
          <p className="text-sm text-slate-400">
            Switch difficulty filters or generate fresh project briefs with Gemini AI.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((project) => {
            const doneCount = project.steps.filter((s) => s.done).length;
            const pct = project.steps.length
              ? Math.round((doneCount / project.steps.length) * 100)
              : 0;

            return (
              <article
                key={project.id}
                className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300">
                      <span>{project.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        ~{project.estimatedWeeks} weeks
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-300">{project.techStack.join(' · ')}</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">{project.title}</h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Project status for ${project.title}`}
                      value={project.status}
                      onChange={(e) =>
                        updateProjectStatus(project.id, e.target.value as ProjectIdea['status'])
                      }
                      className="px-3 py-1.5 bg-[#070D1D] border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                    >
                      <option value="not_started">Not Started</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Problem Statement & Summary */}
                <div className="grid md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-300 mb-1">
                      Problem Statement
                    </h4>
                    <p className="text-slate-300 leading-relaxed">{project.problemStatement}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-slate-300 mb-1">
                      Solution Overview
                    </h4>
                    <p className="text-slate-200 leading-relaxed">{project.summary}</p>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-6 pt-3 border-t border-slate-800/80">
                  {/* Build Checklist & Learning Objectives */}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">
                          Step-by-Step Development Plan
                        </span>
                        <span className="font-mono tabular-nums text-cyan-300">{pct}% done</span>
                      </div>
                      <div className="space-y-2">
                        {project.steps.map((step) => (
                          <button
                            key={step.id}
                            type="button"
                            role="checkbox"
                            aria-checked={step.done}
                            onClick={() => toggleProjectStep(project.id, step.id)}
                            className="w-full flex items-start gap-2.5 text-left py-1.5 group"
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                step.done
                                  ? 'bg-blue-600 border-blue-500 text-white'
                                  : 'bg-[#070D1D] border-slate-600 group-hover:border-blue-400'
                              }`}
                            >
                              {step.done && <CheckCircle2 className="w-3 h-3" aria-hidden="true" />}
                            </span>
                            <span
                              className={`text-sm ${
                                step.done ? 'line-through text-slate-400' : 'text-slate-200'
                              }`}
                            >
                              {step.title}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {project.learningObjectives?.length > 0 && (
                      <div className="pt-2 border-t border-slate-800/70 space-y-1.5">
                        <h4 className="text-xs font-semibold text-slate-300">
                          Learning Objectives
                        </h4>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {project.learningObjectives.map((obj) => (
                            <li key={obj}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Outcomes, Portfolio Advice & GitHub Publishing Guidance */}
                  <div className="space-y-4 text-sm">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-300 mb-1">
                        Expected Outcome
                      </h4>
                      <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                        {project.expectedOutcome}
                      </p>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-cyan-300 mb-1">
                        Portfolio Presentation Tip
                      </h4>
                      <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                        {project.portfolioTip}
                      </p>
                    </div>
                    {project.githubGuidance?.length > 0 && (
                      <div className="p-3.5 bg-[#070D1D] border border-slate-800 rounded-lg space-y-1.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>GitHub Publishing Guidance</span>
                        </div>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {project.githubGuidance.map((tip) => (
                            <li key={tip}>{tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

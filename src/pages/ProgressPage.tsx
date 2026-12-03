import React from 'react';
import { BarChart3, CheckCircle2, FolderGit2, Map } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function ProgressPage() {
  const { workspace, setRoute } = useWorkspace();

  const roadmapDone = workspace.roadmap.filter((m) => m.status === 'completed').length;
  const roadmapTotal = workspace.roadmap.length || 1;
  const roadmapPct = Math.round((roadmapDone / roadmapTotal) * 100);

  const projectStepsDone = workspace.projects.reduce(
    (acc, p) => acc + p.steps.filter((s) => s.done).length,
    0
  );
  const projectStepsTotal =
    workspace.projects.reduce((acc, p) => acc + p.steps.length, 0) || 1;
  const projectPct = Math.round((projectStepsDone / projectStepsTotal) * 100);

  const dailyDone = workspace.learningStudio.dailyTasks.filter((t) => t.completed).length;
  const dailyTotal = workspace.learningStudio.dailyTasks.length || 1;
  const dailyPct = Math.round((dailyDone / dailyTotal) * 100);

  const avgSkillReadiness = workspace.learningStudio.skillGaps.length
    ? Math.round(
        workspace.learningStudio.skillGaps.reduce(
          (acc, g) => acc + Math.min(100, (g.currentLevel / Math.max(1, g.targetLevel)) * 100),
          0
        ) / workspace.learningStudio.skillGaps.length
      )
    : 0;

  const overallReadiness = Math.round(
    (roadmapPct + projectPct + avgSkillReadiness + dailyPct) / 4
  );

  const phaseBreakdown = (
    ['Immediate (0–3 Months)', 'Short-Term (3–9 Months)', 'Long-Term (9–24 Months)'] as const
  ).map((phase) => {
    const items = workspace.roadmap.filter((m) => m.phase === phase);
    const done = items.filter((m) => m.status === 'completed').length;
    return {
      phase,
      done,
      total: items.length,
      pct: items.length ? Math.round((done / items.length) * 100) : 0,
    };
  });

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (overallReadiness / 100) * circumference;

  return (
    <div className="space-y-6">
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-cyan-400 font-medium">
            <BarChart3 className="w-4 h-4" />
            <span>Progress & Readiness Analytics</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Career Readiness for {workspace.assessment.displayName}
          </h2>
          <p className="text-sm text-slate-300">
            Live rollup across roadmap milestones, skill gap closure, learning consistency, and
            project execution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRoute('dashboard')}
          className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg whitespace-nowrap shrink-0"
        >
          Back to Dashboard
        </button>
      </section>

      {/* Overall Ring + 3 Sub-Scores */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128">
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="#1E293B"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="64"
                cy="64"
                r={radius}
                stroke="url(#readinessGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
              />
              <defs>
                <linearGradient id="readinessGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold font-mono tabular-nums text-white">
                {overallReadiness}%
              </span>
              <span className="text-[11px] text-slate-400">Overall Readiness</span>
            </div>
          </div>

          <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
            Calculated from your active roadmap ({roadmapPct}%), skill readiness ({avgSkillReadiness}
            %), projects ({projectPct}%), and daily study rhythm ({dailyPct}%).
          </p>
        </div>

        <div className="lg:col-span-7 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5">
          <h3 className="text-base font-semibold text-white">Roadmap Phase Breakdown</h3>
          <div className="space-y-4">
            {phaseBreakdown.map((item) => (
              <div key={item.phase} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{item.phase}</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {item.done}/{item.total} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2.5 bg-[#070D1D] rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-violet-400 transition-all duration-300"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-800/80">
            <div className="bg-[#070D1D] border border-slate-800/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Map className="w-3.5 h-3.5 text-blue-400" />
                <span>Streak</span>
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                {workspace.learningStreak}d
              </div>
            </div>
            <div className="bg-[#070D1D] border border-slate-800/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <FolderGit2 className="w-3.5 h-3.5 text-violet-400" />
                <span>Build Steps</span>
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                {projectStepsDone}/{projectStepsTotal}
              </div>
            </div>
            <div className="bg-[#070D1D] border border-slate-800/80 rounded-lg p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Daily Tasks</span>
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
                {dailyDone}/{dailyTotal}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Skill Bands Summary */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">
          Skill Progression Path (Beginner → Intermediate → Advanced)
        </h3>
        <div className="grid md:grid-cols-3 gap-5">
          {(['beginner', 'intermediate', 'advanced'] as const).map((band) => (
            <div key={band} className="bg-[#070D1D] border border-slate-800/80 rounded-lg p-4 space-y-2.5">
              <div className="text-xs font-semibold capitalize text-cyan-300">{band} Tier</div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200">
                {workspace.learningStudio.skillLevels[band].map((sk) => (
                  <li key={sk}>{sk}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

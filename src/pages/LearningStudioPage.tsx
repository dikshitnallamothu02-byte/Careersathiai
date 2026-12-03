import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { sanitizeExternalUrl } from '../lib/careerUtils';

export function LearningStudioPage() {
  const {
    workspace,
    regenerateLearningPlan,
    toggleDailyTask,
    toggleScheduleDay,
    toggleCodingChallenge,
    togglePracticalExercise,
    aiLoading,
  } = useWorkspace();

  const [tab, setTab] = useState<'gaps' | 'schedule' | 'quiz' | 'challenge'>('gaps');
  const [focusTopic, setFocusTopic] = useState('');
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizChecked, setQuizChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const studio = workspace.learningStudio;

  useEffect(() => {
    setSelectedAnswers({});
    setQuizChecked(false);
    setShowHint(false);
    setShowSolution(false);
  }, [workspace.profileId, studio.quiz.topic, studio.codingChallenge.title]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedAnswers({});
    setQuizChecked(false);
    await regenerateLearningPlan(focusTopic.trim() || undefined);
  };

  return (
    <div className="space-y-6">
      {/* Studio Header + Custom Topic AI Generator */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white">AI Learning Studio</h2>
            <p className="text-sm text-slate-300">
              Beginner-to-advanced skill plans, free resources, weekly schedule, coding challenges,
              and quizzes for <span className="text-white">{workspace.targetGoal}</span>.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-cyan-300">
            Streak: {workspace.learningStreak} days · {workspace.assessment.hoursPerWeek} hrs/week
          </div>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-col sm:flex-row gap-3 pt-2">
          <input
            type="text"
            aria-label="Focus topic for custom learning plan"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="Focus topic (e.g., Python Security Scripting, OWASP Top 10, React State)..."
            className="flex-1 px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={aiLoading === 'learning'}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {aiLoading === 'learning' ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Generate Learning Plan</span>
          </button>
        </form>
      </section>

      {/* Studio Tabs */}
      <div
        role="tablist"
        aria-label="Learning Studio sections"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'gaps'}
          onClick={() => setTab('gaps')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'gaps' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Skill Gaps & Levels
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'schedule'}
          onClick={() => setTab('schedule')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'schedule' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Daily & Weekly Study Plan
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'challenge'}
          onClick={() => setTab('challenge')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'challenge' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Coding Challenge
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quiz'}
          onClick={() => setTab('quiz')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'quiz' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Quiz & Assignment
        </button>
      </div>

      {tab === 'gaps' && (
        <div className="space-y-6">
          {/* Beginner / Intermediate / Advanced Tiers */}
          <div className="grid md:grid-cols-3 gap-4">
            {(['beginner', 'intermediate', 'advanced'] as const).map((tier) => (
              <div
                key={tier}
                className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-2.5"
              >
                <div className="text-xs font-semibold capitalize text-cyan-300">{tier} Skills</div>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200">
                  {(studio.skillLevels?.[tier] || []).map((sk) => (
                    <li key={sk}>{sk}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Skill Gaps */}
            <div className="lg:col-span-6 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-white">Identified Skill Gaps</h3>
              <div className="space-y-4">
                {studio.skillGaps.map((gap) => (
                  <div
                    key={gap.skill}
                    className="pb-4 border-b border-slate-800/70 last:border-b-0 last:pb-0 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-white">{gap.skill}</span>
                      <span
                        className={`text-xs font-medium ${
                          gap.priority === 'High'
                            ? 'text-amber-400'
                            : gap.priority === 'Medium'
                              ? 'text-cyan-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {gap.priority} · {gap.levelBand}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Current readiness for ${gap.skill}`}
                      aria-valuenow={gap.currentLevel}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-2 bg-[#070D1D] rounded-full overflow-hidden border border-slate-800"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
                        style={{ width: `${gap.currentLevel}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>{gap.reason}</span>
                      <span className="font-mono tabular-nums shrink-0 ml-2">
                        {gap.currentLevel}% → {gap.targetLevel}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Learning Resources */}
            <div className="lg:col-span-6 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-semibold text-white">Recommended Courses & Resources</h3>
              <div className="divide-y divide-slate-800/80">
                {studio.resources.map((res) => {
                  const safeUrl = sanitizeExternalUrl(res.url);
                  return (
                    <div
                      key={res.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                          <span className="text-cyan-300">{res.provider}</span>
                          <span aria-hidden="true">·</span>
                          <span>{res.type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400">{res.cost}</span>
                          <span aria-hidden="true">·</span>
                          <span>{res.duration}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-white">{res.title}</h4>
                      </div>
                      {safeUrl ? (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-md whitespace-nowrap shrink-0"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                          Unavailable link
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Weekly Study Plan</h3>
            <div className="divide-y divide-slate-800/80">
              {studio.weeklySchedule.map((item) => (
                <div key={item.day} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.completed}
                    onClick={() => toggleScheduleDay(item.day)}
                    className="flex items-start gap-3 text-left flex-1"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        item.completed
                          ? 'bg-blue-600 border-blue-500 text-white'
                          : 'bg-[#070D1D] border-slate-600'
                      }`}
                    >
                      {item.completed && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-cyan-300">{item.day}</div>
                      <div
                        className={`text-sm ${
                          item.completed ? 'line-through text-slate-400' : 'text-slate-100'
                        }`}
                      >
                        {item.focus}
                      </div>
                    </div>
                  </button>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {item.hours} hrs
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Daily Study Tasks</h3>
            <div className="divide-y divide-slate-800/80">
              {studio.dailyTasks.map((task) => (
                <div key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={task.completed}
                    onClick={() => toggleDailyTask(task.id)}
                    className="flex items-start gap-3 text-left flex-1"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                        task.completed
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-[#070D1D] border-slate-600'
                      }`}
                    >
                      {task.completed && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    </span>
                    <div>
                      <div className="text-xs text-slate-400">{task.category}</div>
                      <div
                        className={`text-sm ${
                          task.completed ? 'line-through text-slate-400' : 'text-slate-100'
                        }`}
                      >
                        {task.title}
                      </div>
                    </div>
                  </button>
                  <span className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
                    {task.durationMins}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'challenge' && (
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
                <Code2 className="w-4 h-4" />
                <span>{studio.codingChallenge.language} Coding Challenge</span>
              </div>
              <h3 className="text-lg font-bold text-white">{studio.codingChallenge.title}</h3>
            </div>
            <button
              type="button"
              onClick={toggleCodingChallenge}
              className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                studio.codingChallenge.completed
                  ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                  : 'bg-blue-600 hover:bg-blue-500 border-blue-500 text-white'
              }`}
            >
              {studio.codingChallenge.completed ? 'Challenge Completed' : 'Mark Challenge Solved'}
            </button>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{studio.codingChallenge.prompt}</p>

          <pre className="p-4 bg-[#070D1D] border border-slate-800 rounded-lg text-xs font-mono text-cyan-200 overflow-x-auto">
            <code>{studio.codingChallenge.starterCode}</code>
          </pre>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium bg-[#070D1D] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-lg"
            >
              {showHint ? 'Hide Hint' : 'Show Hint'}
            </button>
            <button
              type="button"
              onClick={() => setShowSolution((v) => !v)}
              className="px-3.5 py-2 text-xs font-medium bg-[#070D1D] hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-lg"
            >
              {showSolution ? 'Hide Approach' : 'Show Solution Approach'}
            </button>
          </div>

          {showHint && (
            <div className="p-4 bg-blue-950/30 border border-blue-500/30 rounded-lg text-xs sm:text-sm text-blue-100">
              <strong className="text-cyan-300">Hint: </strong>
              {studio.codingChallenge.hint}
            </div>
          )}
          {showSolution && (
            <div className="p-4 bg-violet-950/30 border border-violet-500/30 rounded-lg text-xs sm:text-sm text-violet-100">
              <strong className="text-violet-300">Approach: </strong>
              {studio.codingChallenge.solutionOutline}
            </div>
          )}
        </div>
      )}

      {tab === 'quiz' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">{studio.quiz.topic}</h3>
                {quizChecked && (
                  <p aria-live="polite" className="text-xs text-cyan-300 font-mono tabular-nums mt-1">
                    Score:{' '}
                    {
                      studio.quiz.questions.filter(
                        (q) => selectedAnswers[q.id] === q.correctIndex
                      ).length
                    }{' '}
                    / {studio.quiz.questions.length} correct
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setQuizChecked(true)}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md"
              >
                Check Answers
              </button>
            </div>

            <div className="space-y-6">
              {studio.quiz.questions.map((q, qIdx) => {
                const chosen = selectedAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="space-y-2.5 pb-5 border-b border-slate-800/70 last:border-b-0 last:pb-0"
                  >
                    <p className="text-sm font-medium text-white">
                      <span className="font-mono text-cyan-400 mr-2">0{qIdx + 1}.</span>
                      {q.question}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = chosen === optIdx;
                        const isRight = q.correctIndex === optIdx;
                        let style =
                          'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500';
                        if (quizChecked) {
                          if (isRight) {
                            style = 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200';
                          } else if (isPicked && !isRight) {
                            style = 'bg-rose-950/50 border-rose-500/60 text-rose-200';
                          }
                        } else if (isPicked) {
                          style = 'bg-blue-600/20 border-blue-500 text-white';
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={isPicked}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`w-full text-left px-3.5 py-2.5 text-xs sm:text-sm rounded-lg border transition-colors ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizChecked && (
                      <p className="text-xs text-cyan-200/90 pt-1">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4 h-fit">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-violet-300">Practical Assignment</span>
              <button
                type="button"
                onClick={togglePracticalExercise}
                className={`px-3 py-1 text-xs font-medium rounded-md border ${
                  studio.practicalExercise.completed
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-[#070D1D] border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {studio.practicalExercise.completed ? 'Completed' : 'Mark Complete'}
              </button>
            </div>
            <h3 className="text-lg font-bold text-white">{studio.practicalExercise.title}</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              {studio.practicalExercise.objective}
            </p>
            <ol className="space-y-2.5 pt-2 border-t border-slate-800/80">
              {studio.practicalExercise.steps.map((step, i) => (
                <li key={step} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200">
                  <span className="font-mono tabular-nums text-cyan-400 shrink-0">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

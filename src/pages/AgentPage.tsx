import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeReadinessMetrics, MODULE_TO_ROUTE } from '../lib/careerUtils';

export function AgentPage() {
  const {
    workspace,
    setRoute,
    refreshAgentPlan,
    toggleAgentAction,
    chooseAgentCheckpoint,
    sendAgentChat,
    aiLoading,
  } = useWorkspace();

  const [promptInput, setPromptInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  const plan = workspace.agentPlan;

  const {
    completedMilestones: roadmapDone,
    projectStepsDone,
    projectStepsTotal,
  } = useMemo(() => computeReadinessMetrics(workspace), [workspace]);

  const handleRefresh = async (e: React.FormEvent) => {
    e.preventDefault();
    await refreshAgentPlan(promptInput.trim() || undefined);
    setPromptInput('');
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput;
    setChatInput('');
    await sendAgentChat(msg);
  };

  return (
    <div className="space-y-6">
      {/* Connected Context Header */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-cyan-400 font-medium">
              <Bot className="w-4 h-4" />
              <span>Personal AI Career Agent</span>
              <span aria-hidden="true">·</span>
              <span>{plan.weekLabel}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">{plan.focusTheme}</h2>
            <p className="text-sm text-slate-300">
              Reads your live state: Roadmap ({roadmapDone}/{workspace.roadmap.length} milestones),
              Project Builder ({projectStepsDone}/{projectStepsTotal} steps),{' '}
              {workspace.learningStudio.skillGaps.length} skill gaps, and{' '}
              {workspace.trackedOpportunities.length} tracked opportunities.
            </p>
          </div>
        </div>

        <form onSubmit={handleRefresh} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            aria-label="Update constraints or weekly focus for AI plan recomputation"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Update your constraints or focus (e.g., 'Preparing for SIH next week, adjust tasks')..."
            className="flex-1 px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={aiLoading === 'agent'}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {aiLoading === 'agent' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            <span>Recompute Weekly Plan</span>
          </button>
        </form>
      </section>

      {/* Next Best Action */}
      <section className="bg-gradient-to-r from-[#0F1E3F] to-[#0D1528] border border-blue-500/35 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
            <span>Next Best Action</span>
            <span aria-hidden="true">·</span>
            <span>{plan.nextBestAction.module}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{plan.nextBestAction.estimatedTime}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-white">{plan.nextBestAction.title}</h3>
          <p className="text-sm text-slate-200 leading-relaxed">
            <span className="text-slate-400 font-medium">Why this matters: </span>
            {plan.nextBestAction.whyItMatters}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRoute(MODULE_TO_ROUTE[plan.nextBestAction.module])}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-center"
        >
          <span>Execute in {plan.nextBestAction.module}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Main Grid: Weekly Plan + Right Column (Chat + Controls) */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Weekly Actions + Context-Aware AI Career Chat */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Weekly Action Plan & Rationale</h3>
            <div className="divide-y divide-slate-800/80">
              {plan.weeklyActions.map((item) => (
                <div key={item.id} className="py-4 first:pt-1 last:pb-1 flex items-start gap-3">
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
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-cyan-300">{item.day}</span>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => setRoute(MODULE_TO_ROUTE[item.module])}
                          className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                        >
                          {item.module}
                        </button>
                      </div>
                    </div>
                    <p
                      className={`text-sm font-medium ${
                        item.completed ? 'line-through text-slate-400' : 'text-white'
                      }`}
                    >
                      {item.action}
                    </p>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.rationale}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Context-Aware AI Career Chat */}
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-cyan-400" />
                <h3 className="text-base font-semibold text-white">
                  Ask Your Context-Aware Career Agent
                </h3>
              </div>
              <span className="text-xs text-slate-400">Uses live profile & progress</span>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-label="Career agent conversation"
              className="space-y-3 max-h-72 overflow-y-auto pr-1"
            >
              {workspace.agentChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3.5 rounded-lg text-xs sm:text-sm space-y-1.5 ${
                    msg.role === 'user'
                      ? 'bg-blue-600/20 border border-blue-500/30 text-white ml-8'
                      : 'bg-[#070D1D] border border-slate-800 text-slate-200 mr-4'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{msg.role === 'user' ? workspace.assessment.displayName : 'CareerSaathi Agent'}</span>
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  </div>
                  <p className="leading-relaxed">{msg.content}</p>
                  {msg.suggestedNext && (
                    <p className="text-xs text-cyan-300 pt-1">
                      Recommended next: {msg.suggestedNext}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleChatSend} className="flex gap-2 pt-2 border-t border-slate-800/80">
              <input
                type="text"
                aria-label="Ask your career agent a question"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask about streams, next skills, project readiness, or internships..."
                className="flex-1 px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={aiLoading === 'chat' || !chatInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                {aiLoading === 'chat' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Ask</span>
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Missing Skills + Student Decision Checkpoint */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-amber-400 text-sm font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Missing Skills to Watch</span>
            </div>
            <ul className="space-y-2.5 text-sm text-slate-200 pt-1">
              {plan.missingSkillsAlert.map((skill) => (
                <li
                  key={skill}
                  className="pb-2 border-b border-slate-800/70 last:border-b-0 last:pb-0"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
            <div>
              <p className="text-xs font-medium text-violet-300 mb-1">
                Student Decision Control
              </p>
              <h3 className="text-base font-semibold text-white">
                {plan.decisionCheckpoint.question}
              </h3>
            </div>
            <div className="space-y-2">
              {plan.decisionCheckpoint.options.map((opt) => {
                const chosen = plan.decisionCheckpoint.selectedOption === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() => chooseAgentCheckpoint(opt)}
                    className={`w-full text-left p-3 text-xs sm:text-sm rounded-lg border transition-colors ${
                      chosen
                        ? 'bg-violet-600/20 border-violet-500 text-white'
                        : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-slate-400">
              AI advises; you decide. Changing this preference guides your next weekly recompute.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

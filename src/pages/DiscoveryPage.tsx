import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  GitCompare,
  Loader2,
  Map,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { normalizeCareerRecommendation } from '../data/careerFallbackEngine';

export function DiscoveryPage() {
  const {
    workspace,
    runAiDiscovery,
    selectCareer,
    viewCareerRoadmap,
    compareCareer,
    setRoute,
    aiLoading,
    recommendationMeta,
  } = useWorkspace();

  const [filter, setFilter] = useState<'all' | 'emerging' | string>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const recommendations = useMemo(
    () =>
      workspace.careerRecommendations.map((r, idx) =>
        normalizeCareerRecommendation(r, idx, r.isFallback)
      ),
    [workspace.careerRecommendations]
  );

  const filtered = useMemo(
    () =>
      recommendations.filter((rec) => {
        if (filter === 'all') return true;
        if (filter === 'emerging') return rec.isEmerging;
        return rec.category === filter;
      }),
    [recommendations, filter]
  );

  const categories = useMemo(
    () => Array.from(new Set(recommendations.map((r) => r.category))),
    [recommendations]
  );
  const isGenerating = aiLoading === 'discovery';
  const hasFallbackItems =
    recommendationMeta.source === 'fallback' || recommendations.some((r) => r.isFallback);

  const handleExploreCareer = (careerId: string) => {
    selectCareer(careerId);
    setExpandedIds((prev) => ({
      ...prev,
      [careerId]: true,
    }));
  };

  const toggleExpand = (careerId: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [careerId]: !prev[careerId],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            AI Career Discovery & Indian Pathway Comparison
          </h2>
          <p className="text-sm text-slate-300">
            Tailored to your academic stage ({workspace.assessment.educationLevel}), subjects (
            {workspace.assessment.subjects.slice(0, 3).join(', ') || 'General'}), strengths, and
            preferences. Compare options, view roadmaps, or regenerate anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setRoute('profile')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Edit Signals</span>
          </button>
          <button
            type="button"
            onClick={() => void runAiDiscovery()}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>
              {isGenerating ? 'Generating Recommendations...' : 'Regenerate Recommendations'}
            </span>
          </button>
        </div>
      </section>

      {/* Loading Indicator */}
      {isGenerating && (
        <section
          aria-live="polite"
          className="bg-[#0D1528] border border-blue-500/40 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-cyan-400 animate-spin shrink-0" />
            <div>
              <h3 className="text-sm font-semibold text-white">
                Generating personalized career recommendations for {workspace.assessment.displayName}
              </h3>
              <p className="text-xs text-slate-400">
                Matching your education level ({workspace.assessment.educationLevel}), subjects,
                strengths, and Indian academic pathways...
              </p>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-28 rounded-lg bg-[#070D1D] border border-slate-800/80 animate-pulse p-4 space-y-2"
              >
                <div className="h-3 w-1/3 bg-slate-800 rounded" />
                <div className="h-4 w-2/3 bg-slate-800 rounded" />
                <div className="h-3 w-full bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Success / Fallback Notification */}
      {!isGenerating && recommendationMeta.source === 'gemini' && recommendationMeta.message && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 bg-emerald-950/30 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-medium text-emerald-100">{recommendationMeta.message}</p>
              <p className="text-xs text-emerald-300/80">
                Synced at {recommendationMeta.generatedAt} · Model:{' '}
                {recommendationMeta.modelUsed || 'gemini-4-hydrogen'}
              </p>
            </div>
          </div>
        </div>
      )}

      {!isGenerating && recommendationMeta.source !== 'gemini' && hasFallbackItems && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 bg-amber-950/30 border border-amber-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm text-amber-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-100">
                Fallback Recommendations Active (Local Career Engine)
              </p>
              <p className="text-xs text-amber-200/80 mt-0.5">
                {recommendationMeta.message ||
                  'Gemini AI was temporarily unavailable, so CareerSaathi matched your exact assessment signals locally against Indian education & industry pathways.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void runAiDiscovery()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-100 bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/50 rounded-lg whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry Gemini AI</span>
          </button>
        </div>
      )}

      {/* Filter Controls */}
      <div
        role="tablist"
        aria-label="Filter career pathways"
        className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            filter === 'all' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          All Pathways ({recommendations.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'emerging'}
          onClick={() => setFilter('emerging')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            filter === 'emerging' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Emerging Tech
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={filter === cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === cat ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Empty State */}
      {filtered.length === 0 && !isGenerating ? (
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
          <Compass className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-lg font-semibold text-white">No career recommendations loaded</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            Click below to analyze your profile and generate at least 5 personalized Indian career
            recommendations.
          </p>
          <button
            type="button"
            onClick={() => void runAiDiscovery()}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
          >
            <Sparkles className="w-4 h-4" />
            <span>Get Career Recommendations</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((rec, idx) => {
            const isSelected = workspace.selectedCareerId === rec.id;
            const isExpanded = expandedIds[rec.id] ?? idx === 0;

            return (
              <article
                key={rec.id}
                className={`bg-[#0D1528] border rounded-xl p-6 space-y-5 transition-colors ${
                  isSelected ? 'border-blue-500/70' : 'border-slate-800/80'
                }`}
              >
                {/* Card Top Header + Match Score */}
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-cyan-300">
                      <span className="font-mono tabular-nums text-slate-400">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{rec.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-semibold text-cyan-300">
                        {rec.confidenceScore}/100 Match
                      </span>
                      {rec.isEmerging && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-violet-300">Emerging Pathway</span>
                        </>
                      )}
                      {rec.isFallback && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300">Fallback Recommendation</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-white">{rec.title}</h3>

                    {rec.description && (
                      <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
                        {rec.description}
                      </p>
                    )}

                    {/* Match Score Meter */}
                    <div className="flex items-center gap-3 pt-1 max-w-sm">
                      <div
                        role="progressbar"
                        aria-label={`Match score for ${rec.title}`}
                        aria-valuenow={rec.confidenceScore}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="flex-1 h-1.5 bg-[#070D1D] rounded-full overflow-hidden border border-slate-800"
                      >
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
                          style={{ width: `${rec.confidenceScore}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-300">
                        {rec.confidenceScore}%
                      </span>
                    </div>
                  </div>

                  {/* Action Buttons: Explore Career, View Roadmap, Compare Careers */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleExploreCareer(rec.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-blue-600 hover:bg-blue-500 text-white'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                      <span>{isSelected ? 'Exploring Goal' : 'Explore Career'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => viewCareerRoadmap(rec.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-cyan-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Map className="w-3.5 h-3.5 text-cyan-400" />
                      <span>View Roadmap</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => compareCareer(rec.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <GitCompare className="w-3.5 h-3.5 text-violet-400" />
                      <span>Compare Careers</span>
                    </button>
                  </div>
                </div>

                {/* Why It Matches & Required Indian Education */}
                <div className="grid md:grid-cols-2 gap-6 pt-3 border-t border-slate-800/80">
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold text-slate-300">
                      Why this career matches you
                    </h4>
                    <p className="text-sm text-slate-200 leading-relaxed">{rec.whyItFits}</p>
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-semibold text-slate-300">
                      Required Education & Indian Pathway
                    </h4>
                    <p className="text-sm text-cyan-200/90 leading-relaxed">{rec.indianPathway}</p>
                  </div>
                </div>

                {/* Technical & Soft Skills + Future Opportunities */}
                <div className="grid md:grid-cols-2 gap-6 pt-3 border-t border-slate-800/80 text-xs">
                  <div className="space-y-2">
                    <div>
                      <span className="font-semibold text-slate-300">Technical Skills: </span>
                      <span className="text-slate-200">{rec.skillsRequired.join(' · ')}</span>
                    </div>
                    {rec.softSkillsRequired && rec.softSkillsRequired.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-300">Soft Skills: </span>
                        <span className="text-slate-300">{rec.softSkillsRequired.join(' · ')}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div>
                      <span className="font-semibold text-slate-300">Future Opportunities: </span>
                      <span className="text-slate-200">{rec.opportunitiesOutlook}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-300">Starter Roles: </span>
                      <span className="text-cyan-300">{rec.starterRoles.join(' · ')}</span>
                    </div>
                  </div>
                </div>

                {/* Expandable Beginner Roadmap, Recommended Projects & Degree Comparison */}
                <div className="pt-2 border-t border-slate-800/80">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => toggleExpand(rec.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                        <span>Hide Beginner Roadmap, Projects & Pathway Table</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                        <span>Show Beginner Roadmap, Recommended Projects & Degree Comparison</span>
                      </>
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-4 space-y-5">
                      <div className="grid md:grid-cols-2 gap-6">
                        {/* Beginner Learning Roadmap */}
                        <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-4 space-y-2.5">
                          <div className="flex items-center justify-between text-xs">
                            <h4 className="font-semibold text-white">Beginner Learning Roadmap</h4>
                            <span className="font-mono tabular-nums text-slate-400">
                              {rec.learningTimeline}
                            </span>
                          </div>
                          <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                            {(rec.beginnerRoadmap || []).map((step, sIdx) => (
                              <li key={sIdx} className="leading-relaxed">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* Recommended Projects */}
                        <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-4 space-y-2.5">
                          <h4 className="text-xs font-semibold text-white">
                            Recommended Starter Projects
                          </h4>
                          <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside">
                            {(rec.recommendedProjects || []).map((proj, pIdx) => (
                              <li key={pIdx} className="leading-relaxed">
                                {proj}
                              </li>
                            ))}
                          </ul>
                          <div className="pt-2 border-t border-slate-800/80 text-xs">
                            <span className="font-semibold text-slate-300">
                              Alternative Pathways:{' '}
                            </span>
                            <span className="text-slate-400">
                              {rec.alternativePathways.join(' · ')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Stream & Degree Comparison Table */}
                      {rec.degreeComparisons.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-semibold text-slate-300">
                            Stream & Degree Pathway Comparison
                          </h4>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="border-b border-slate-800 text-slate-400">
                                  <th scope="col" className="py-2 pr-4 font-medium">Pathway Option</th>
                                  <th scope="col" className="py-2 pr-4 font-medium">Timeline</th>
                                  <th scope="col" className="py-2 pr-4 font-medium">Entry Exams / Route</th>
                                  <th scope="col" className="py-2 pr-4 font-medium">Advantages</th>
                                  <th scope="col" className="py-2 font-medium">Trade-offs</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                                {rec.degreeComparisons.map((cmp) => (
                                  <tr key={cmp.option}>
                                    <td className="py-2.5 pr-4 font-medium text-white">
                                      {cmp.option}
                                    </td>
                                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                                      {cmp.duration}
                                    </td>
                                    <td className="py-2.5 pr-4 text-cyan-300">{cmp.entryExams}</td>
                                    <td className="py-2.5 pr-4 text-slate-300">{cmp.pros}</td>
                                    <td className="py-2.5 text-slate-400">{cmp.tradeoffs}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useMemo, useState } from 'react';
import { Check, GitCompare } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CAREER_COMPARISON_CATALOG } from '../data/demoJourneys';

export function CareerComparisonPage() {
  const { workspace, setRoute, preferredCompareCareerId, setPreferredCompareCareerId } =
    useWorkspace();

  // Combine student's discovered recommendations + curated comparison catalog
  const allCareers = useMemo(
    () => [
      ...workspace.careerRecommendations,
      ...CAREER_COMPARISON_CATALOG.filter(
        (cat) => !workspace.careerRecommendations.some((r) => r.title === cat.title)
      ),
    ],
    [workspace.careerRecommendations]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    allCareers.slice(0, 3).map((c) => c.id)
  );

  const careerIdsKey = allCareers.map((c) => c.id).join('|');

  useEffect(() => {
    const validIds = new Set(allCareers.map((c) => c.id));
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id));
      if (filtered.length > 0) return filtered;
      return allCareers.slice(0, 3).map((c) => c.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace.profileId, careerIdsKey]);

  useEffect(() => {
    if (!preferredCompareCareerId) return;
    if (allCareers.some((c) => c.id === preferredCompareCareerId)) {
      setSelectedIds((prev) => {
        if (prev.includes(preferredCompareCareerId)) return prev;
        return [preferredCompareCareerId, ...prev.slice(0, 2)];
      });
    }
    setPreferredCompareCareerId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredCompareCareerId]);

  const toggleCareer = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const compared = useMemo(
    () => allCareers.filter((c) => selectedIds.includes(c.id)),
    [allCareers, selectedIds]
  );

  return (
    <div className="space-y-6">
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-cyan-400 font-medium">
            <GitCompare className="w-4 h-4" />
            <span>Side-by-Side Explorer</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            Compare Indian Career & Skill Pathways
          </h2>
          <p className="text-sm text-slate-300">
            Select up to 3 careers below to compare required skills, Indian education entry paths,
            timelines, and alternative routes side by side.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRoute('discovery')}
          className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg whitespace-nowrap shrink-0"
        >
          Back to AI Discovery
        </button>
      </section>

      {/* Career Selector Strip */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Choose up to 3 careers to compare ({compared.length} selected)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {allCareers.map((career) => {
            const active = selectedIds.includes(career.id);
            return (
              <button
                key={career.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCareer(career.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                  active
                    ? 'bg-blue-600/20 border-blue-500 text-cyan-200'
                    : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                }`}
              >
                {active && <Check className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />}
                <span>{career.title}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Comparison Matrix */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-800 bg-[#070D1D]">
                <th scope="col" className="p-4 text-xs font-semibold text-slate-400 w-44">Dimension</th>
                {compared.map((c) => (
                  <th key={c.id} scope="col" className="p-4 align-top">
                    <div className="flex items-center justify-between gap-2 text-xs text-cyan-400 font-medium">
                      <span>{c.category}</span>
                      <span className="font-mono tabular-nums">{c.confidenceScore}% match</span>
                    </div>
                    <div className="text-base font-bold text-white mt-0.5">{c.title}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs sm:text-sm">
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">Why it fits / Overview</th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-slate-300 align-top leading-relaxed">
                    {c.whyItFits}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">
                  Indian Education Route
                </th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-cyan-200/90 align-top leading-relaxed">
                    {c.indianPathway}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">Core Skills Required</th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-slate-200 align-top">
                    {(c.skillsRequired || []).join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">Learning Timeline</th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 font-mono tabular-nums text-slate-300 align-top">
                    {c.learningTimeline || '6–12 months'}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">
                  Opportunities Outlook
                </th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-slate-300 align-top leading-relaxed">
                    {c.opportunitiesOutlook || 'Growing across Indian tech & product companies.'}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">Alternative Pathways</th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-slate-400 align-top leading-relaxed">
                    {c.alternativePathways.join(' · ')}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="p-4 font-semibold text-slate-300 align-top">Starter Roles</th>
                {compared.map((c) => (
                  <td key={c.id} className="p-4 text-slate-200 align-top">
                    {c.starterRoles.join(' · ')}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

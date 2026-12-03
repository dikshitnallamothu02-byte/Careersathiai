import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  ExternalLink,
  Info,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { SAMPLE_OPPORTUNITIES } from '../data/demoJourneys';
import { sanitizeExternalUrl } from '../lib/careerUtils';
import type {
  OpportunityCategory,
  OpportunityItem,
  TrackedOpportunity,
} from '../types/career';

const ALL_CATEGORIES: Array<'All' | OpportunityCategory> = [
  'All',
  'Hackathon',
  'Buildathon',
  'Ideathon',
  'Coding Competition',
  'Internship',
  'Scholarship',
  'Fellowship',
  'Workshop',
  'College Event',
  'Live Project',
];

const ALL_STAGES: Array<'All' | OpportunityItem['educationStage']> = [
  'All',
  'School (10–12)',
  'Diploma / UG',
  'B.Tech / College',
  'All Students',
];

export function OpportunitiesPage() {
  const { workspace, trackOpportunity, untrackOpportunity } = useWorkspace();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | OpportunityCategory>('All');
  const [stageFilter, setStageFilter] =
    useState<'All' | OpportunityItem['educationStage']>('All');
  const [viewMode, setViewMode] = useState<'all' | 'tracked'>('all');
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    setEditingNotes({});
  }, [workspace.profileId]);

  const trackedMap = useMemo(
    () => new Map(workspace.trackedOpportunities.map((t) => [t.opportunityId, t])),
    [workspace.trackedOpportunities]
  );

  const filtered = useMemo(
    () =>
      SAMPLE_OPPORTUNITIES.filter((opp) => {
        if (viewMode === 'tracked' && !trackedMap.has(opp.id)) return false;
        if (typeFilter !== 'All' && opp.type !== typeFilter) return false;
        if (stageFilter !== 'All' && opp.educationStage !== stageFilter) return false;
        if (query.trim()) {
          const q = query.toLowerCase();
          return (
            opp.title.toLowerCase().includes(q) ||
            opp.organizer.toLowerCase().includes(q) ||
            opp.location.toLowerCase().includes(q) ||
            opp.eligibility.toLowerCase().includes(q) ||
            opp.skillsMatched.some((s) => s.toLowerCase().includes(q))
          );
        }
        return true;
      }),
    [viewMode, trackedMap, typeFilter, stageFilter, query]
  );

  return (
    <div className="space-y-6">
      {/* Header + Verified vs Sample Notice */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Opportunity Hub</h2>
            <p className="text-sm text-slate-300">
              Filter hackathons, buildathons, ideathons, coding competitions, internships,
              scholarships, fellowships, workshops, college events, and live projects.
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-cyan-300">
            {workspace.trackedOpportunities.length} tracked in pipeline
          </div>
        </div>

        <div className="p-3.5 bg-[#070D1D] border border-slate-800 rounded-lg flex items-start gap-3 text-xs text-slate-300">
          <Info className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" />
          <p>
            <strong className="text-slate-100">Transparency Standard:</strong> Verified Official
            Portals link directly to official government, IIT, or organizer pages, while sample
            entries are explicitly labeled as illustrative cycles. Always check live dates on the
            official source before applying.
          </p>
        </div>
      </section>

      {/* Search & Filters */}
      <section className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              aria-label="Search opportunities by title, location, eligibility, or skill"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, location, eligibility, or skill..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#0D1528] border border-slate-800 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Opportunity view mode"
              className="flex items-center gap-1 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'all'}
                onClick={() => setViewMode('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'all' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                All Listings
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'tracked'}
                onClick={() => setViewMode('tracked')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  viewMode === 'tracked'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                My Tracker ({workspace.trackedOpportunities.length})
              </button>
            </div>

            <select
              aria-label="Filter by education stage"
              value={stageFilter}
              onChange={(e) =>
                setStageFilter(e.target.value as 'All' | OpportunityItem['educationStage'])
              }
              className="px-3 py-2 bg-[#0D1528] border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-blue-500"
            >
              {ALL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Education Levels' : st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div
          role="tablist"
          aria-label="Filter opportunities by category"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#0D1528] border border-slate-800/80 rounded-lg"
        >
          {ALL_CATEGORIES.map((type) => (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={typeFilter === type}
              onClick={() => setTypeFilter(type)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                typeFilter === type
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </section>

      {/* Listings */}
      {filtered.length === 0 ? (
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-10 text-center space-y-3">
          <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
          <h3 className="text-lg font-semibold text-white">No matching opportunities</h3>
          <p className="text-sm text-slate-400">
            Adjust your category, education level, or search keywords to inspect listings.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {filtered.map((opp) => {
            const tracked = trackedMap.get(opp.id);
            const noteVal =
              editingNotes[opp.id] !== undefined
                ? editingNotes[opp.id]
                : tracked?.notes || '';

            return (
              <article
                key={opp.id}
                className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-cyan-300">
                      <span>{opp.type}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          opp.verificationType === 'Verified Official Portal'
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }
                      >
                        {opp.verificationType}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-400">{opp.deadline}</span>
                  </div>

                  <h3 className="text-lg font-bold text-white">{opp.title}</h3>
                  <p className="text-xs text-slate-400">
                    {opp.organizer} · {opp.educationStage}
                  </p>
                  <p className="text-sm text-slate-300 leading-relaxed">{opp.summary}</p>

                  <div className="space-y-1 pt-2 border-t border-slate-800/80 text-xs">
                    <div>
                      <span className="text-slate-400">Eligibility: </span>
                      <span className="text-slate-200">{opp.eligibility}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Location: </span>
                      <span className="text-slate-200">{opp.location}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Skills Matched: </span>
                      <span className="text-cyan-300">{opp.skillsMatched.join(' · ')}</span>
                    </div>
                  </div>
                </div>

                {/* Action & Tracking Footer */}
                <div className="pt-4 border-t border-slate-800/80 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {(() => {
                      const safeSourceUrl = sanitizeExternalUrl(opp.sourceUrl);
                      return safeSourceUrl ? (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
                        >
                          <span>{opp.sourceLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">{opp.sourceLabel}</span>
                      );
                    })()}

                    {!tracked ? (
                      <button
                        type="button"
                        onClick={() => trackOpportunity(opp.id, 'saved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                        <span>Bookmark</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Application status for ${opp.title}`}
                          value={tracked.status}
                          onChange={(e) =>
                            trackOpportunity(
                              opp.id,
                              e.target.value as TrackedOpportunity['status'],
                              noteVal
                            )
                          }
                          className="px-2.5 py-1.5 bg-[#070D1D] border border-slate-700 rounded-md text-xs text-emerald-300 font-medium focus:outline-none focus:border-blue-500"
                        >
                          <option value="saved">Bookmarked</option>
                          <option value="applied">Applied</option>
                          <option value="interviewing">Interviewing</option>
                          <option value="shortlisted">Shortlisted</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => untrackOpportunity(opp.id)}
                          aria-label={`Remove ${opp.title} from tracker`}
                          className="p-1.5 text-slate-400 hover:text-rose-400 bg-[#070D1D] border border-slate-800 rounded-md"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {tracked && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        aria-label={`Personal notes for ${opp.title}`}
                        value={noteVal}
                        onChange={(e) =>
                          setEditingNotes((prev) => ({ ...prev, [opp.id]: e.target.value }))
                        }
                        placeholder="Add personal note, SPOC contact, or submission link..."
                        className="flex-1 px-3 py-1.5 bg-[#070D1D] border border-slate-800 rounded-md text-xs text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                      />
                      <button
                        type="button"
                        onClick={() => trackOpportunity(opp.id, tracked.status, noteVal)}
                        className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md whitespace-nowrap"
                      >
                        Save Note
                      </button>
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

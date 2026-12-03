import React, { useEffect, useRef, useState } from 'react';
import { Check, Settings } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { EducationLevel } from '../types/career';

export function ProfilePage() {
  const { workspace, updateAssessmentProfile, runAiDiscovery, setRoute } = useWorkspace();

  const [form, setForm] = useState(workspace.assessment);
  const [subjectsText, setSubjectsText] = useState(workspace.assessment.subjects.join(', '));
  const [skillsText, setSkillsText] = useState(workspace.assessment.currentSkills.join(', '));
  const [hoursText, setHoursText] = useState(String(workspace.assessment.hoursPerWeek));
  const [savedNotice, setSavedNotice] = useState(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setForm(workspace.assessment);
    setSubjectsText(workspace.assessment.subjects.join(', '));
    setSkillsText(workspace.assessment.currentSkills.join(', '));
    setHoursText(String(workspace.assessment.hoursPerWeek));
  }, [workspace.profileId, workspace.assessment]);

  useEffect(() => {
    setSavedNotice(false);
  }, [workspace.profileId]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const buildUpdatedProfile = () => {
    const parseList = (txt: string) =>
      txt
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    return {
      ...form,
      displayName: form.displayName.trim() || 'Student',
      streamOrBranch: form.streamOrBranch.trim() || `${form.educationLevel} General`,
      hoursPerWeek: Math.max(1, Math.min(60, Number(hoursText) || 8)),
      subjects: parseList(subjectsText),
      currentSkills: parseList(skillsText),
    };
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateAssessmentProfile(buildUpdatedProfile());
    setSavedNotice(true);
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleRerunDiscovery = () => {
    const updated = buildUpdatedProfile();
    updateAssessmentProfile(updated);
    setRoute('discovery');
    void runAiDiscovery(updated);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">Student Profile</h2>
          <p className="text-sm text-slate-300">
            Update your education stage, subjects, current skills, study hours, and constraints
            anytime. Your AI recommendations adapt automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRoute('settings')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg whitespace-nowrap shrink-0"
        >
          <Settings className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Google Security & Settings</span>
        </button>
      </section>

      <form
        onSubmit={handleSave}
        className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Academic & Career Signals</h3>
          <div aria-live="polite">
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Changes saved
              </span>
            )}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="profile-edu" className="block text-xs font-medium text-slate-300 mb-1.5">
              Education Stage
            </label>
            <select
              id="profile-edu"
              value={form.educationLevel}
              onChange={(e) =>
                setForm({ ...form, educationLevel: e.target.value as EducationLevel })
              }
              className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            >
              <option value="Class 10">Class 10</option>
              <option value="Class 12 / Intermediate">Class 12 / Intermediate</option>
              <option value="Diploma">Diploma</option>
              <option value="College - B.Tech / BE">College - B.Tech / BE</option>
              <option value="College - Degree / Other">College - Degree / Other</option>
              <option value="Fresher / Job Seeker">Fresher / Job Seeker</option>
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="profile-stream"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Stream / Course / Branch
            </label>
            <input
              id="profile-stream"
              type="text"
              value={form.streamOrBranch}
              onChange={(e) => setForm({ ...form, streamOrBranch: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label
              htmlFor="profile-hours"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Weekly Hours Available
            </label>
            <input
              id="profile-hours"
              type="number"
              min={1}
              max={60}
              value={hoursText}
              onChange={(e) => setHoursText(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white font-mono tabular-nums focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="profile-subjects"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Subjects (comma-separated)
          </label>
          <input
            id="profile-subjects"
            type="text"
            value={subjectsText}
            onChange={(e) => setSubjectsText(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="profile-skills"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Current Skills (comma-separated)
          </label>
          <input
            id="profile-skills"
            type="text"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="profile-ambitions"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Short-Term & Long-Term Goals
          </label>
          <textarea
            id="profile-ambitions"
            rows={2}
            value={form.ambitions}
            onChange={(e) => setForm({ ...form, ambitions: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label
            htmlFor="profile-constraints"
            className="block text-xs font-medium text-slate-300 mb-1.5"
          >
            Real-World Constraints
          </label>
          <textarea
            id="profile-constraints"
            rows={2}
            value={form.constraints}
            onChange={(e) => setForm({ ...form, constraints: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            Save Profile Preferences
          </button>
          <button
            type="button"
            onClick={handleRerunDiscovery}
            className="px-4 py-2.5 text-xs font-medium text-cyan-300 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg"
          >
            Get Career Recommendations
          </button>
        </div>
      </form>
    </div>
  );
}

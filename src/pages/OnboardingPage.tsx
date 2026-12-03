import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { isSparseAssessment, normalizeAssessmentProfile } from '../data/careerFallbackEngine';
import type { AssessmentProfile, EducationLevel } from '../types/career';

const EDUCATION_LEVELS: EducationLevel[] = [
  'Class 10',
  'Class 12 / Intermediate',
  'Diploma',
  'College - B.Tech / BE',
  'College - Degree / Other',
  'Fresher / Job Seeker',
];

const SUBJECT_SUGGESTIONS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Computer Science',
  'Biology',
  'Economics',
  'Accountancy',
  'Data Structures & Algorithms',
  'DBMS / SQL',
  'Design & Arts',
];

const INTEREST_SUGGESTIONS = [
  'Building Apps & Websites',
  'AI & Data Science',
  'Solving Logic Puzzles',
  'UI/UX & Product Design',
  'Robotics & Electronics',
  'Finance & Tech Startups',
  'Cybersecurity & Networks',
  'Teaching & Mentoring',
];

const ACTIVITY_SUGGESTIONS = [
  'Sketching app or product ideas',
  'Debugging code or tech issues',
  'Participating in hackathons / quizzes',
  'Analyzing data & spreadsheets',
  'Explaining concepts to classmates',
  'Building small automation scripts',
];

const STRENGTH_SUGGESTIONS = [
  'Analytical Problem Solving',
  'Visual & Spatial Thinking',
  'Consistent Self-Learning',
  'Clear Writing & Communication',
  'Team Coordination',
  'Rapid Prototyping',
];

const WORK_STYLES = [
  'Hands-on building & prototyping',
  'Research & deep problem solving',
  'Design & human storytelling',
  'Structured leadership & strategy',
];

const SKILL_SUGGESTIONS = [
  'HTML & CSS',
  'Python',
  'JavaScript / TypeScript',
  'React',
  'C / C++ / Java',
  'SQL',
  'Git & GitHub',
  'Figma / Canva',
  'Excel / Spreadsheets',
];

export function OnboardingPage() {
  const { workspace, completeOnboarding, switchJourney, setRoute, aiLoading } = useWorkspace();
  const [step, setStep] = useState(1);

  const [form, setForm] = useState<AssessmentProfile>({
    ...workspace.assessment,
    displayName:
      workspace.assessment.displayName === 'Aarav Sharma'
        ? ''
        : workspace.assessment.displayName,
  });
  const [customSubject, setCustomSubject] = useState('');
  const [customSkill, setCustomSkill] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleListItem = (
    field: 'subjects' | 'interests' | 'favoriteActivities' | 'strengths' | 'currentSkills',
    value: string
  ) => {
    setForm((prev) => {
      const list = prev[field];
      return {
        ...prev,
        [field]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value],
      };
    });
  };

  const addCustomTag = (
    field: 'subjects' | 'currentSkills',
    value: string,
    clear: () => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].includes(clean) ? prev[field] : [...prev[field], clean],
    }));
    clear();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || aiLoading === 'discovery') return;
    setSubmitting(true);
    try {
      const finalized = normalizeAssessmentProfile({
        ...form,
        displayName: form.displayName.trim() || 'Student',
        streamOrBranch: form.streamOrBranch.trim() || `${form.educationLevel} General`,
        ambitions:
          form.ambitions.trim() ||
          'Explore career options aligned to my strengths and build practical projects.',
      });
      await completeOnboarding(finalized);
    } finally {
      setSubmitting(false);
    }
  };

  const sparseSignals = isSparseAssessment(normalizeAssessmentProfile(form));

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 py-8 px-4 sm:px-6">
      <a href="#main-content" className="skip-link">
        Skip to assessment form
      </a>
      <main id="main-content" tabIndex={-1} className="max-w-3xl mx-auto space-y-6 outline-none">
        {/* Top Navigation Back & Demo Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">Or inspect sample:</span>
            <button
              type="button"
              onClick={() => switchJourney('demo_class10', 'dashboard')}
              className="px-3 py-1.5 bg-[#0D1528] hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 whitespace-nowrap"
            >
              Class 10 Demo
            </button>
            <button
              type="button"
              onClick={() => switchJourney('demo_cse', 'dashboard')}
              className="px-3 py-1.5 bg-[#0D1528] hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 whitespace-nowrap"
            >
              CSE Demo
            </button>
          </div>
        </div>

        {/* Assessment Header */}
        <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-cyan-400 font-mono tabular-nums">
              <span>Holistic Career Assessment</span>
              <span>Step {step} of 4</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              Tell CareerSaathi about your real context
            </h1>
            <p className="text-sm text-slate-300">
              We never base career suggestions on a single checkbox. Combining your subjects,
              favorite activities, work style, time budget, and constraints gives grounded paths
              you can always edit later.
            </p>
            <div
              role="progressbar"
              aria-label="Assessment progress"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={4}
              className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden pt-0"
            >
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {step === 1 && (
              <div className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="onboarding-name"
                      className="block text-sm font-medium text-slate-200 mb-1.5"
                    >
                      Your First Name
                    </label>
                    <input
                      id="onboarding-name"
                      type="text"
                      value={form.displayName}
                      onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                      placeholder="e.g., Rohan, Priya"
                      className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="onboarding-edu"
                      className="block text-sm font-medium text-slate-200 mb-1.5"
                    >
                      Current Education Stage
                    </label>
                    <select
                      id="onboarding-edu"
                      value={form.educationLevel}
                      onChange={(e) =>
                        setForm({ ...form, educationLevel: e.target.value as EducationLevel })
                      }
                      className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-blue-500"
                    >
                      {EDUCATION_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-stream"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Current Board, Stream, or Engineering Branch
                  </label>
                  <input
                    id="onboarding-stream"
                    type="text"
                    value={form.streamOrBranch}
                    onChange={(e) => setForm({ ...form, streamOrBranch: e.target.value })}
                    placeholder="e.g., CBSE Class 10, Class 12 MPC, B.Tech CSE 2nd Year"
                    className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <p className="block text-sm font-medium text-slate-200 mb-2">
                    Subjects you enjoy or study currently
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUBJECT_SUGGESTIONS.map((subj) => {
                      const active = form.subjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleListItem('subjects', subj)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-blue-600/20 border-blue-500 text-cyan-200'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      aria-label="Add another subject"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      placeholder="Add another subject..."
                      className="flex-1 px-3 py-2 bg-[#070D1D] border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addCustomTag('subjects', customSubject, () => setCustomSubject(''))
                      }
                      className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <p className="block text-sm font-medium text-slate-200 mb-2">
                    Areas that spark your curiosity
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {INTEREST_SUGGESTIONS.map((item) => {
                      const active = form.interests.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleListItem('interests', item)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-blue-600/20 border-blue-500 text-cyan-200'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="block text-sm font-medium text-slate-200 mb-2">
                    Activities you lose track of time doing
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ACTIVITY_SUGGESTIONS.map((item) => {
                      const active = form.favoriteActivities.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleListItem('favoriteActivities', item)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-violet-600/20 border-violet-500 text-violet-200'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="block text-sm font-medium text-slate-200 mb-2">
                    Personal strengths (even outside marks)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STRENGTH_SUGGESTIONS.map((item) => {
                      const active = form.strengths.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleListItem('strengths', item)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-cyan-600/20 border-cyan-500 text-cyan-200'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <p id="work-style-label" className="block text-sm font-medium text-slate-200 mb-2">
                    Preferred Work Style
                  </p>
                  <div
                    role="radiogroup"
                    aria-labelledby="work-style-label"
                    className="grid sm:grid-cols-2 gap-3"
                  >
                    {WORK_STYLES.map((style) => {
                      const active = form.workStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setForm({ ...form, workStyle: style })}
                          className={`p-3.5 text-left text-sm rounded-lg border transition-colors ${
                            active
                              ? 'bg-blue-600/20 border-blue-500 text-white'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {style}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="onboarding-ambitions"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Your Questions, Confusion, or Career Ambitions
                  </label>
                  <textarea
                    id="onboarding-ambitions"
                    rows={4}
                    value={form.ambitions}
                    onChange={(e) => setForm({ ...form, ambitions: e.target.value })}
                    placeholder="e.g., I'm finishing Class 10 and unsure between PCM for B.Tech CSE vs Design (UCEED). Or: I'm in 3rd-year CSE aiming for AI/Backend internships."
                    className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <p className="block text-sm font-medium text-slate-200 mb-2">
                    Current Skills (select any you have tried)
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SKILL_SUGGESTIONS.map((skill) => {
                      const active = form.currentSkills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleListItem('currentSkills', skill)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-blue-600/20 border-blue-500 text-cyan-200'
                              : 'bg-[#070D1D] border-slate-700/80 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {skill}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="text"
                      aria-label="Add another skill"
                      value={customSkill}
                      onChange={(e) => setCustomSkill(e.target.value)}
                      placeholder="Add another skill..."
                      className="flex-1 px-3 py-2 bg-[#070D1D] border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        addCustomTag('currentSkills', customSkill, () => setCustomSkill(''))
                      }
                      className="px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="onboarding-hours" className="font-medium text-slate-200">
                      Available Study & Build Time per Week
                    </label>
                    <span className="font-mono tabular-nums text-cyan-300 font-semibold">
                      {form.hoursPerWeek} hrs / week
                    </span>
                  </div>
                  <input
                    id="onboarding-hours"
                    type="range"
                    min={3}
                    max={30}
                    value={form.hoursPerWeek}
                    onChange={(e) => setForm({ ...form, hoursPerWeek: Number(e.target.value) })}
                    className="w-full accent-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="onboarding-constraints"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Real-World Constraints (city, device, budget, exam schedule)
                  </label>
                  <textarea
                    id="onboarding-constraints"
                    rows={3}
                    value={form.constraints}
                    onChange={(e) => setForm({ ...form, constraints: e.target.value })}
                    placeholder="e.g., Need free online resources, balancing board exams, Tier-2 college without on-campus AI recruiters."
                    className="w-full px-3.5 py-2.5 bg-[#070D1D] border border-slate-700 rounded-lg text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {sparseSignals && (
                  <p className="text-xs text-cyan-300 bg-blue-950/30 border border-blue-500/30 rounded-lg px-3.5 py-2.5">
                    Only a few signals are selected so far—you can still submit right away to get
                    broad starter recommendations for {form.educationLevel}, or go back to add
                    subjects and interests for tighter matching.
                  </p>
                )}
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between gap-4">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-300 hover:text-white bg-slate-900 border border-slate-700 rounded-lg"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              ) : (
                <span className="text-xs text-slate-400">You can adjust everything later.</span>
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting || aiLoading === 'discovery'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting || aiLoading === 'discovery' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing Profile...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Get Career Recommendations</span>
                      <Check className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

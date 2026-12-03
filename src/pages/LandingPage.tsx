import React from 'react';
import {
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Compass,
  FolderGit2,
  Lock,
  Map,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ResilientImage } from '../components/ResilientImage';
import { GoogleAuthModal } from '../components/GoogleAuthModal';

export function LandingPage() {
  const {
    setRoute,
    switchJourney,
    startFreshOnboarding,
    user,
    setShowAuthModal,
  } = useWorkspace();

  const modules = [
    {
      num: '01',
      title: 'AI Career Discovery & Comparison',
      desc: 'Holistic assessment across interests, subjects, strengths, and constraints with side-by-side Indian stream, degree, and emerging-tech comparisons.',
      icon: Compass,
    },
    {
      num: '02',
      title: 'Personalized Career Roadmap',
      desc: 'Adaptive timeline covering education, skills, certifications, projects, hackathons, internships, and interview readiness milestones.',
      icon: Map,
    },
    {
      num: '03',
      title: 'AI Learning Studio',
      desc: 'Beginner-to-advanced skill mapping, daily and weekly study plans, NPTEL/SWAYAM resources, quizzes, coding challenges, and assignments.',
      icon: BookOpen,
    },
    {
      num: '04',
      title: 'AI Project Builder',
      desc: 'Progressive projects with problem statements, learning objectives, build steps, portfolio presentation tips, and GitHub publishing guidance.',
      icon: FolderGit2,
    },
    {
      num: '05',
      title: 'Opportunity Hub',
      desc: 'Filter hackathons, buildathons, ideathons, internships, scholarships, and fellowships with official source links and application tracking.',
      icon: Briefcase,
    },
    {
      num: '06',
      title: 'Personal AI Career Agent',
      desc: 'Connects every module to generate your 3 daily priorities ("What Should I Do Today?"), weekly action plans, and profile-aware guidance.',
      icon: Bot,
    },
  ];

  return (
    <div id="top" className="min-h-screen bg-[#060B18] text-slate-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <GoogleAuthModal />

      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-800/80 bg-[#060B18]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CareerSaathi AI
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#journeys"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Demo Journeys
            </a>
            <a
              href="#modules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Career OS
            </a>
            <a
              href="#trust"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Google Security
            </a>
            <button
              type="button"
              onClick={() => setRoute('dashboard')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (user ? setRoute('dashboard') : setShowAuthModal(true))}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Sign In with Google'}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-6 pt-12 pb-14 lg:pt-16 lg:pb-20">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
              <p className="text-sm font-medium text-cyan-400">
                Your Personal AI Career Companion — From Career Confusion to Career Success.
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.08] tracking-tight text-white [text-wrap:balance] max-w-2xl">
                One intelligent Career OS from Class 10 clarity to your first job.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                Built for Indian Class 10, Class 12, Diploma, B.Tech, and fresher students.
                Connects career assessment, side-by-side comparisons, adaptive roadmaps, coding
                practice, GitHub projects, opportunities, and daily prioritized actions.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={startFreshOnboarding}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Start Smart Onboarding</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => switchJourney('demo_class10', 'dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-200 bg-[#0D1528] hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Try Demo Without Login</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-cyan-300 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Secure with Google Account</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-800/80 bg-[#0D1528] flex flex-col">
                <ResilientImage
                  src="/src/assets/images/hero_career_compass_1796306135686.jpg"
                  alt="CareerSaathi AI geometric career navigation pathway"
                  className="w-full h-64 lg:h-full object-cover min-h-[260px]"
                  fallbackLabel="CareerSaathi Navigation OS"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Capability Strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-800/80 pt-8">
            <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5">
              <div className="text-2xl font-bold font-mono tabular-nums text-white">3 Daily</div>
              <p className="text-sm text-slate-400 mt-1">
                Prioritized "What Should I Do Today?" tasks adapted to your progress
              </p>
            </div>
            <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5">
              <div className="text-2xl font-bold font-mono tabular-nums text-cyan-300">
                10th to Job
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Class 10, 12, Diploma, B.Tech & Fresher Indian pathways
              </p>
            </div>
            <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5">
              <div className="text-2xl font-bold font-mono tabular-nums text-violet-300">
                Google Secured
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Sign in with Google to protect personal progress, or run incognito demo
              </p>
            </div>
            <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-5">
              <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400">
                10 Hub Types
              </div>
              <p className="text-sm text-slate-400 mt-1">
                Hackathons, buildathons, internships, scholarships & live projects
              </p>
            </div>
          </div>
        </section>

        {/* Student Journeys Section */}
        <section id="journeys" className="border-t border-slate-800/80 bg-[#070D1D] py-16">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-medium text-cyan-400 mb-2">Interactive Demo Journeys</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
                Explore realistic Indian student journeys in one click
              </h2>
              <p className="text-slate-300 mt-2 text-sm sm:text-base">
                Accessible immediately without authentication so judges and students can test every
                module end-to-end.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Demo A: Class 10 */}
              <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col">
                <ResilientImage
                  src="/src/assets/images/journey_class10_student_1796306137143.jpg"
                  alt="Indian Class 10 student studying at desk"
                  className="w-full h-56 object-cover"
                  fallbackLabel="Demo A: Class 10 Student Journey"
                />
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-cyan-300">
                      <span>Demo A · Class 10 Student</span>
                      <span aria-hidden="true">·</span>
                      <span>No Career Clarity</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">10 hrs/week</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      Aarav Sharma — Stream Discovery to Product Engineering
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Completed Class 10 with no stream clarity. Inspect how CareerSaathi discovers
                      interests, compares PCM + CS vs Design vs BCA, builds a 2-year roadmap, and
                      surfaces school buildathons like ATL Marathon.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => switchJourney('demo_class10', 'dashboard')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>Launch Demo A (Class 10)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Demo B: B.Tech CSE */}
              <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl overflow-hidden flex flex-col">
                <ResilientImage
                  src="/src/assets/images/journey_cse_student_1796306138031.jpg"
                  alt="Indian B.Tech CSE college student coding in university lab"
                  className="w-full h-56 object-cover"
                  fallbackLabel="Demo B: B.Tech CSE Student Journey"
                />
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-violet-300">
                      <span>Demo B · B.Tech CSE Student</span>
                      <span aria-hidden="true">·</span>
                      <span>Cybersecurity & Python</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">14 hrs/week</span>
                    </div>
                    <h3 className="text-xl font-bold text-white">
                      Ananya Iyer — Basic Coding to Cybersecurity & SDE Internships
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Knows basic C & Python but unsure what to learn next. Inspect her AppSec vs
                      Backend roadmap, Python security learning plan, HeaderGuard GitHub project,
                      SIH / NPTEL tracking, and weekly agent plan.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => switchJourney('demo_cse', 'dashboard')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <span>Launch Demo B (B.Tech CSE)</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Six Connected Modules */}
        <section id="modules" className="max-w-7xl mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <p className="text-sm font-medium text-cyan-400 mb-2">Integrated Career OS</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
              Six connected modules powered by one persistent student profile
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.num}
                  className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono tabular-nums text-cyan-400">
                      {mod.num}.
                    </span>
                    <Icon className="w-4 h-4 text-slate-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{mod.title}</h3>
                  <p className="text-sm text-slate-300 leading-relaxed">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Google Account Security & Trust Section */}
        <section id="trust" className="border-t border-slate-800/80 bg-[#070D1D] py-14">
          <div className="max-w-7xl mx-auto px-6">
            <div className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 sm:p-8 grid md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-5 space-y-3">
                <div className="inline-flex items-center gap-2 text-cyan-400 text-sm font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Google Account Security & Student Trust</span>
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Protected by verified Google login and honest AI guidance
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Sign in with your Google Account to isolate your workspace to your verified UID,
                  or test the full platform immediately in zero-login Demo Mode.
                </p>
              </div>
              <div className="md:col-span-7 grid sm:grid-cols-2 gap-4 text-sm text-slate-200">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>Verified Google Authentication & owner-only Firestore rules.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>No guarantees of college admissions, salaries, or job offers.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>Clear separation of verified official portals vs sample listings.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                  <span>Students can edit goals, profile data, and decisions anytime.</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="font-semibold text-slate-200">CareerSaathi AI</div>
          <div>Your Personal AI Career Companion — From Career Confusion to Career Success.</div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setRoute('dashboard')}
              className="hover:text-white transition-colors"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={startFreshOnboarding}
              className="hover:text-white transition-colors"
            >
              Onboarding
            </button>
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="hover:text-white transition-colors"
            >
              Google Sign-In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  FolderGit2,
  GitCompare,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Map,
  Menu,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
  AlertCircle,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute } from '../types/career';
import { ResilientImage } from './ResilientImage';
import { GoogleAuthModal } from './GoogleAuthModal';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'discovery', label: 'Career Discovery', icon: Compass },
  { id: 'comparison', label: 'Career Comparison', icon: GitCompare },
  { id: 'roadmap', label: 'Career Roadmap', icon: Map },
  { id: 'learning', label: 'Learning Studio', icon: BookOpen },
  { id: 'projects', label: 'Project Builder', icon: FolderGit2 },
  { id: 'opportunities', label: 'Opportunity Hub', icon: Briefcase },
  { id: 'agent', label: 'AI Career Agent', icon: Bot },
  { id: 'progress', label: 'Progress Tracking', icon: BarChart3 },
  { id: 'profile', label: 'Student Profile', icon: UserCheck },
  { id: 'settings', label: 'Settings & Security', icon: Settings },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'Overview',
  onboarding: 'Student Onboarding',
  dashboard: 'Student Dashboard',
  discovery: 'AI Career Discovery',
  comparison: 'Career Comparison',
  roadmap: 'Career Roadmap',
  learning: 'AI Learning Studio',
  projects: 'AI Project Builder',
  opportunities: 'Opportunity Hub',
  agent: 'AI Career Agent',
  progress: 'Progress Tracking',
  profile: 'Student Profile',
  settings: 'Settings & Google Account Security',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    setRoute,
    workspace,
    user,
    requireGoogleGate,
    setShowAuthModal,
    syncStatus,
    aiError,
    clearAiError,
    switchJourney,
    startFreshOnboarding,
    signInWithGoogle,
    signOutUser,
  } = useWorkspace();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileToggleBtnRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const firstFocusable = mobileDrawerRef.current?.querySelector<HTMLElement>('button, [href]');
    firstFocusable?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileMenuOpen(false);
        mobileToggleBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const handleNav = (id: AppRoute) => {
    setRoute(id);
    setMobileMenuOpen(false);
  };

  const isLockedPersonalWorkspace =
    requireGoogleGate && !user && workspace.journeyType === 'custom';

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 flex flex-col lg:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <GoogleAuthModal />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#080F22] border-r border-slate-800/80 min-h-screen sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setRoute('landing')}
            className="text-left text-lg font-bold tracking-tight text-white hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
          >
            CareerSaathi AI
          </button>
        </div>

        {/* Active Student Card */}
        <div className="px-4 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <ResilientImage
              src={user?.photoURL || workspace.avatarUrl}
              alt={workspace.assessment.displayName}
              className="w-10 h-10 rounded-lg object-cover border border-slate-700/80 shrink-0"
              fallbackLabel={workspace.assessment.displayName}
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-100 truncate">
                {workspace.assessment.displayName}
              </p>
              <p className="text-xs text-slate-400 truncate">
                {workspace.assessment.educationLevel}
              </p>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-800/70">
            <p className="text-[11px] font-medium text-slate-400 mb-2">Demo Journeys</p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={workspace.journeyType === 'demo_class10'}
                onClick={() => switchJourney('demo_class10', route)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  workspace.journeyType === 'demo_class10'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0D1528] text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                Class 10 Demo
              </button>
              <button
                type="button"
                aria-pressed={workspace.journeyType === 'demo_cse'}
                onClick={() => switchJourney('demo_cse', route)}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  workspace.journeyType === 'demo_cse'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0D1528] text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                CSE Demo
              </button>
            </div>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/15 text-cyan-300 border border-blue-500/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Assessment + Google Account Security Control */}
        <div className="p-3.5 border-t border-slate-800/80 space-y-2">
          <button
            type="button"
            onClick={startFreshOnboarding}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-[#0D1528] hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap"
          >
            <GraduationCap className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
            <span>New Assessment</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => signOutUser(false)}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-emerald-300 hover:text-white bg-emerald-950/30 hover:bg-slate-800 border border-emerald-500/30 rounded-lg transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{user.displayName || user.email}</span>
              </span>
              <LogOut className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Google Sign-In</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#080F22]/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setRoute('landing')}
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          CareerSaathi AI
        </button>

        <div className="flex items-center gap-2">
          {!user ? (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setRoute('settings')}
              className="px-2.5 py-1.5 text-xs font-medium text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-md whitespace-nowrap shrink-0"
            >
              Secured
            </button>
          )}
          <button
            ref={mobileToggleBtnRef}
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="p-2 text-slate-300 hover:text-white bg-[#0D1528] border border-slate-800 rounded-md"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Slide Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          ref={mobileDrawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="lg:hidden fixed inset-0 z-40 bg-[#060B18]/95 pt-16 px-4 pb-6 overflow-y-auto"
        >
          <nav className="space-y-1.5" aria-label="Mobile modules">
            <div className="flex items-center justify-between pb-2">
              <span className="text-xs font-semibold text-slate-400">Navigation Menu</span>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  mobileToggleBtnRef.current?.focus();
                }}
                aria-label="Close mobile menu"
                className="px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-[#0D1528] border border-slate-700 rounded-md"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pb-3 border-b border-slate-800">
              <button
                type="button"
                onClick={() => {
                  switchJourney('demo_class10', 'dashboard');
                  setMobileMenuOpen(false);
                }}
                className="px-3 py-2 text-xs font-medium bg-[#0D1528] border border-slate-700 rounded-lg text-slate-200"
              >
                Class 10 Demo (Aarav)
              </button>
              <button
                type="button"
                onClick={() => {
                  switchJourney('demo_cse', 'dashboard');
                  setMobileMenuOpen(false);
                }}
                className="px-3 py-2 text-xs font-medium bg-[#0D1528] border border-slate-700 rounded-lg text-slate-200"
              >
                CSE Demo (Ananya)
              </button>
            </div>

            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                    active
                      ? 'bg-blue-600/20 text-cyan-300 border border-blue-500/30'
                      : 'text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  startFreshOnboarding();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-2.5 text-sm font-medium bg-slate-800 text-white rounded-lg"
              >
                Start Fresh Assessment
              </button>
              {!user ? (
                <button
                  type="button"
                  onClick={() => {
                    void signInWithGoogle();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 text-sm font-medium bg-blue-600 text-white rounded-lg"
                >
                  Sign In with Google
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser(false);
                    setMobileMenuOpen(false);
                  }}
                  className="w-full py-2.5 text-sm font-medium bg-slate-900 border border-slate-700 text-slate-200 rounded-lg"
                >
                  Sign Out ({user.displayName || 'Google Account'})
                </button>
              )}
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Responsive Workspace Top Bar (Single accessible h1 across viewports) */}
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5 lg:py-4 border-b border-slate-800/80 bg-[#070D1D]/90 lg:sticky lg:top-0 z-20 backdrop-blur">
          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <span className="text-slate-400 whitespace-nowrap hidden sm:inline">CareerSaathi OS</span>
            <span className="text-slate-500 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-semibold text-slate-100 truncate">{ROUTE_TITLES[route]}</h1>
          </div>

          <div className="hidden lg:flex items-center gap-4 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setRoute('settings')}
                className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Google Account Verified ·{' '}
                  {syncStatus === 'saving' ? 'Syncing' : 'Firestore Protected'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Demo Mode · Sign in with Google to protect data</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setRoute('agent')}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              AI Career Agent
            </button>
          </div>
        </div>

        {/* Global AI Error Alert */}
        {aiError && (
          <div
            role="alert"
            aria-live="polite"
            className="mx-4 lg:mx-8 mt-4 p-3.5 bg-amber-950/40 border border-amber-500/40 rounded-lg flex items-start justify-between gap-3 text-sm text-amber-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
              <p>{aiError}</p>
            </div>
            <button
              type="button"
              onClick={clearAiError}
              className="text-xs font-medium text-amber-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto focus:outline-none"
        >
          {isLockedPersonalWorkspace ? (
            <div className="max-w-lg mx-auto my-12 bg-[#0D1528] border border-slate-800 rounded-xl p-6 space-y-4 text-center">
              <Lock className="w-8 h-8 text-cyan-400 mx-auto" aria-hidden="true" />
              <h2 className="text-xl font-bold text-white">
                Google Account Sign-In Required
              </h2>
              <p className="text-sm text-slate-300">
                Workspace lock is enabled in Settings. Sign in with your verified Google account to
                access your personal career data, or open Demo Mode.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Sign In with Google</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchJourney('demo_class10', 'dashboard')}
                  className="px-4 py-2.5 text-sm font-medium text-slate-200 bg-[#070D1D] border border-slate-700 rounded-lg"
                >
                  Open Demo Journey
                </button>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

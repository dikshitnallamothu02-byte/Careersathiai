import React from 'react';
import {
  Cloud,
  Database,
  Lock,
  LogIn,
  LogOut,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function SettingsPage() {
  const {
    user,
    syncStatus,
    aiConfigured,
    requireGoogleGate,
    setRequireGoogleGate,
    signInWithGoogle,
    signOutUser,
    switchJourney,
    resetWorkspaceToDemo,
  } = useWorkspace();

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Google Account Security Section */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-cyan-400 font-medium">
              <ShieldCheck className="w-4 h-4" />
              <span>Google Account Login & Workspace Security</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              {user
                ? `Signed in as ${user.displayName || user.email}`
                : 'Currently in Demo / Guest Browser Mode'}
            </h2>
            <p className="text-sm text-slate-300">
              Authenticate with your Google Account via Firebase Auth to isolate your Career OS
              data to your verified account and sync across devices.
            </p>
          </div>

          <div className="shrink-0">
            {user ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => signOutUser(false)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOutUser(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-amber-300 bg-amber-950/30 hover:bg-amber-950/50 border border-amber-500/30 rounded-lg"
                >
                  <span>Sign Out & Clear Local Cache</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In with Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Account Verification Details */}
        {user && (
          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
            <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-3.5 space-y-1">
              <div className="text-slate-400">Account Email</div>
              <div className="text-slate-100 font-medium truncate">{user.email}</div>
            </div>
            <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-3.5 space-y-1">
              <div className="text-slate-400">Verification Status</div>
              <div className="text-emerald-400 font-medium">
                {user.emailVerified ? 'Google Email Verified' : 'Pending Verification'}
              </div>
            </div>
            <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-3.5 space-y-1">
              <div className="text-slate-400">Cloud Sync</div>
              <div className="text-cyan-300 font-medium capitalize">{syncStatus}</div>
            </div>
          </div>
        )}

        {/* Workspace Lock Toggle */}
        <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Lock className="w-4 h-4 text-cyan-400" />
              <span>Require Google Sign-In for Personal Assessment Workspace</span>
            </div>
            <p className="text-xs text-slate-400">
              When enabled, custom student profiles require an active Google login (Demo journeys
              remain accessible without login).
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={requireGoogleGate}
            onClick={() => setRequireGoogleGate(!requireGoogleGate)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              requireGoogleGate
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-[#070D1D] border-slate-700 text-slate-300'
            }`}
          >
            {requireGoogleGate ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </section>

      {/* AI & Database Configuration */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Platform & Privacy Guarantees</h3>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-slate-200 font-medium">
              <Cloud className="w-4 h-4 text-blue-400" />
              <span>Server-Side Gemini AI</span>
            </div>
            <p className="text-slate-400">
              {aiConfigured
                ? 'Active on backend server. API keys are never exposed in client code.'
                : 'Server API key not configured; local Demo Mode provides realistic sample pathways.'}
            </p>
          </div>
          <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-slate-200 font-medium">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>Firestore Owner-Only Rules</span>
            </div>
            <p className="text-slate-400">
              Documents under /users are strictly scoped to the verified Google owner UID with no
              public collection listing.
            </p>
          </div>
        </div>
      </section>

      {/* Demo Presets */}
      <section className="bg-[#0D1528] border border-slate-800/80 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-semibold text-white">Demo Journeys & Reset</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => switchJourney('demo_class10', 'dashboard')}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg"
          >
            Load Class 10 Demo (Aarav)
          </button>
          <button
            type="button"
            onClick={() => switchJourney('demo_cse', 'dashboard')}
            className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#070D1D] hover:bg-slate-800 border border-slate-700 rounded-lg"
          >
            Load B.Tech CSE Demo (Ananya)
          </button>
          <button
            type="button"
            onClick={resetWorkspaceToDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-amber-300 bg-amber-950/30 hover:bg-amber-950/50 border border-amber-500/30 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Local State</span>
          </button>
        </div>
      </section>
    </div>
  );
}

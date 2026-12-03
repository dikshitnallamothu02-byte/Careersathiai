import React from 'react';
import { Lock, LogIn, ShieldCheck, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export function GoogleAuthModal() {
  const { showAuthModal, setShowAuthModal, signInWithGoogle, switchJourney } = useWorkspace();

  if (!showAuthModal) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-auth-modal-title"
    >
      <div className="max-w-md w-full bg-[#0D1528] border border-slate-700/80 rounded-xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5 text-cyan-400">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <h2 id="google-auth-modal-title" className="text-lg font-bold text-white">
              Secure Google Account Sign-In
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowAuthModal(false)}
            aria-label="Close sign-in dialog"
            className="p-1 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">
          Sign in with your Google account to protect and sync your CareerSaathi roadmap, learning
          progress, projects, and tracked opportunities across devices.
        </p>

        <div className="bg-[#070D1D] border border-slate-800 rounded-lg p-3.5 space-y-2 text-xs text-slate-300">
          <div className="flex items-center gap-2 text-slate-100 font-medium">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Verified Email & Private Workspace Isolation</span>
          </div>
          <p className="text-slate-400">
            Access is restricted strictly to your verified Google UID via Firestore Security Rules.
            No third-party data sharing or unnecessary personal details required.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={signInWithGoogle}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>Continue with Google Account</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAuthModal(false);
              switchJourney('demo_class10', 'dashboard');
            }}
            className="w-full px-4 py-2 text-xs font-medium text-slate-300 hover:text-white bg-[#070D1D] hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors"
          >
            Explore Demo Mode Without Signing In
          </button>
        </div>
      </div>
    </div>
  );
}

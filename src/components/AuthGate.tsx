import React, { useState } from 'react';
import { Lock, Mail, ShieldCheck, Sun, Moon } from 'lucide-react';
import { signInOwnerWithGoogle } from '../services/firebase';

interface AuthGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  ownerAllowlist: string | null;
  authError: string | null;
  onSignedIn: (gmailToken: string | null) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  theme,
  onToggleTheme,
  ownerAllowlist,
  authError,
  onSignedIn,
}) => {
  const [requestGmail, setRequestGmail] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(authError);

  const handleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await signInOwnerWithGoogle(requestGmail);
      onSignedIn(res.gmailAccessToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete Google sign-in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#050D1E] text-slate-900 dark:text-slate-100 px-4 py-6 sm:px-8">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-lg tracking-tight text-[#0B1B3A] dark:text-white">
            VISARA
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            VISIBYL TECHNOLOGIES
          </span>
        </div>
        <button
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-slate-700 dark:text-slate-200 hover:border-blue-500 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      <main className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left space-y-5">
          <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl overflow-hidden border border-slate-200 dark:border-blue-900/50 bg-[#071226] shadow-xl">
            <img
              src="/assets/aistudio/file_00000000354881f486ec5ea68ab57c9e_4cfbd7c4.png"
              alt="VISARA Personal AI Assistant by VISIBYL TECHNOLOGIES"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-3 max-w-md">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1B3A] dark:text-white [text-wrap:balance]">
              Your Private Personal AI Employee
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Voice-first executive operations across lead discovery, WhatsApp Business, Gmail, social publishing, automated follow-ups, and verified payment workflows.
            </p>
          </div>
        </div>

        <div className="w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-blue-600 dark:text-sky-400 text-sm font-semibold">
              <Lock className="w-4 h-4" />
              <span>Private Owner Workspace</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">
              Owner Sign-In
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Public registration is disabled. Sign in with your authorized Google owner account{ownerAllowlist ? ` (${ownerAllowlist})` : ''}.
            </p>
          </div>

          <label className="flex items-start gap-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#071124] cursor-pointer">
            <input
              type="checkbox"
              checked={requestGmail}
              onChange={(e) => setRequestGmail(e.target.checked)}
              className="mt-1 w-4 h-4 accent-blue-600"
            />
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <Mail className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                <span>Request Gmail Read &amp; Send Access</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Optional during sign-in. Allows VISARA to read your inbox and send owner-approved emails.
              </p>
            </div>
          </label>

          {(error || authError) && (
            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
              {error || authError}
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0B1B3A] dark:bg-blue-600 hover:bg-[#132955] dark:hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
          >
            <svg className="w-5 h-5 bg-white rounded-full p-0.5" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span>{loading ? 'Verifying Owner Session...' : 'Sign in with Google'}</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
            <span>
              Protected by Firebase Authentication, Firestore Security Rules, and server-side API isolation.
            </span>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500 dark:text-slate-400">
        VISARA · A VISIBYL TECHNOLOGIES Product · Mobile-Ready SaaS Architecture
      </footer>
    </div>
  );
};

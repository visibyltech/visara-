import React, { useState } from 'react';
import { Lock, ShieldCheck, Sun, Moon, Eye, EyeOff, UserPlus, LogIn } from 'lucide-react';
import { createVisaraAccount, signInOwnerWithPassword } from '../services/firebase';

interface AuthGateProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  ownerAllowlist: string | null;
  authError: string | null;
  onSignedIn: (gmailToken: string | null) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ theme, onToggleTheme, authError }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(authError);

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'signup') {
        await createVisaraAccount(email, password);
      } else {
        await signInOwnerWithPassword(email, password);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const messages: Record<string, string> = {
        'auth/email-already-in-use': 'An account already exists with this email. Please sign in instead.',
        'auth/invalid-email': 'Please enter a valid email address.',
        'auth/invalid-credential': 'The email or password is incorrect.',
        'auth/user-not-found': 'No account exists with this email. Create an account first.',
        'auth/wrong-password': 'The password is incorrect. Please try again.',
        'auth/weak-password': 'Choose a stronger password with at least 6 characters.',
        'auth/operation-not-allowed': 'Email/password sign-in is not enabled in Firebase Authentication.',
        'auth/too-many-requests': 'Too many attempts. Wait a little and try again.',
        'auth/network-request-failed': 'Network connection failed. Check your internet and try again.',
      };
      setError(messages[code || ''] || (err instanceof Error ? err.message : 'Unable to continue. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-slate-50 dark:bg-[#050D1E] text-slate-900 dark:text-slate-100 px-4 py-6 sm:px-8">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="font-display font-bold text-lg tracking-tight text-[#0B1B3A] dark:text-white">VISARA</span><span className="text-xs text-slate-500 dark:text-slate-400">VISIBYL TECHNOLOGIES</span></div>
        <button onClick={onToggleTheme} aria-label="Toggle theme" className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] text-slate-700 dark:text-slate-200">{theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}</button>
      </div>
      <main className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col items-center lg:items-start text-center lg:text-left space-y-5">
          <div className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl overflow-hidden border border-slate-200 dark:border-blue-900/50 bg-[#071226] shadow-xl"><img src="/assets/aistudio/file_00000000354881f486ec5ea68ab57c9e_4cfbd7c4.png" alt="VISARA Personal AI Assistant by VISIBYL TECHNOLOGIES" referrerPolicy="no-referrer" className="w-full h-full object-cover" /></div>
          <div className="space-y-3 max-w-md"><h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0B1B3A] dark:text-white [text-wrap:balance]">Your Private Personal AI Employee</h1><p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">Your AI workspace for tasks, leads, communications, follow-ups and business operations.</p></div>
        </div>
        <div className="w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1730] p-6 sm:p-8 space-y-6">
          <div className="space-y-2"><div className="flex items-center gap-2 text-blue-600 dark:text-sky-400 text-sm font-semibold"><Lock className="w-4 h-4" /><span>Secure VISARA Workspace</span></div><h2 className="font-display text-2xl font-bold text-[#0B1B3A] dark:text-white">{mode === 'signin' ? 'Sign in' : 'Create your account'}</h2><p className="text-sm text-slate-600 dark:text-slate-400">{mode === 'signin' ? 'Sign in with your email address and password.' : 'Create your VISARA account using email and password. Your workspace data is kept separate from other users.'}</p></div>
          <div className="space-y-4">
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700 dark:text-slate-300">Email address</span><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Enter your email address" className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-4 text-sm outline-none focus:border-blue-500" /></label>
            <label className="block space-y-2"><span className="text-sm font-medium text-slate-700 dark:text-slate-300">Password</span><div className="relative"><input type={showPassword?'text':'password'} autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" className="w-full min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071124] px-4 pr-12 text-sm outline-none focus:border-blue-500" /><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">{showPassword?<EyeOff className="w-5 h-5"/>:<Eye className="w-5 h-5"/>}</button></div></label>
          </div>
          {(error || authError) && <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">{error || authError}</div>}
          <button onClick={handleSubmit} disabled={loading || !email.trim() || !password} className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-3 disabled:opacity-60">{loading?'Please wait…':mode==='signin'?'Sign in':'Create account'}</button>
          <div className="text-center text-sm text-slate-500">{mode==='signin'?"Don't have an account?":'Already have an account?'} <button type="button" onClick={()=>{setMode(mode==='signin'?'signup':'signin');setError(null);}} className="font-semibold text-blue-500 underline">{mode==='signin'?'Create account':'Sign in'}</button></div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800"><ShieldCheck className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0"/><span>Protected by Firebase Authentication and owner-scoped Firestore rules.</span></div>
        </div>
      </main>
      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500 dark:text-slate-400">VISARA · A VISIBYL TECHNOLOGIES Product</footer>
    </div>
  );
};

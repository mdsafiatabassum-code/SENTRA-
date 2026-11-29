import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ArrowLeft, KeyRound, Lock, Mail, Shield, UserCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface AuthViewProps {
  onBackToLanding: () => void;
  onEnterDemoMode: () => void;
}

type AuthMode = 'login' | 'signup' | 'forgot';

export const AuthView: React.FC<AuthViewProps> = ({
  onBackToLanding,
  onEnterDemoMode,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setError('Google sign-in popup was closed before completion.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setNotice(
          'Password reset instructions sent if an account exists for this email.'
        );
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(
          msg.includes('operation-not-allowed')
            ? 'Email/Password sign-in is not enabled in the Firebase Console yet. Use Continue with Google or Local Demonstration Mode below.'
            : msg
        );
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        if (!fullName.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await updateProfile(cred.user, { displayName: fullName.trim() });
        await sendEmailVerification(cred.user);
        setNotice(
          'Account created. Please check your inbox to verify your email address.'
        );
      } else {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password provider is not enabled in Firebase Console (Authentication → Sign-in method). Please use Continue with Google or enter Local Demonstration Mode.'
        );
      } else if (msg.includes('invalid-credential')) {
        setError('Invalid email or password.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex flex-col justify-center px-6 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <button
          type="button"
          onClick={onBackToLanding}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to SENTRA overview
        </button>

        <div className="rounded-2xl border border-white/10 bg-[#101629] p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#22D3EE]">
              <Shield className="w-5 h-5" />
              <span className="font-display text-lg font-bold text-white">
                SENTRA
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white">
              {mode === 'login'
                ? 'Sign in to your safety workspace'
                : mode === 'signup'
                  ? 'Create your SENTRA account'
                  : 'Reset your password'}
            </h1>
            <p className="text-xs text-[#94A3B8]">
              Secured with Firebase Authentication and owner-isolated storage.
            </p>
          </div>

          {/* Primary Google Login */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            Continue with Google
          </button>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-white/10 w-full" />
            <span className="bg-[#101629] px-3 text-xs text-[#94A3B8] whitespace-nowrap">
              or with email
            </span>
            <div className="border-t border-white/10 w-full" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#080B16] border border-white/10">
            {(
              [
                ['login', 'Sign In'],
                ['signup', 'Sign Up'],
                ['forgot', 'Reset'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setMode(key);
                  setError('');
                  setNotice('');
                }}
                className={`py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  mode === key
                    ? 'bg-[#8B5CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Vance"
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#CBD5E1]">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="w-full rounded-xl bg-[#080B16] border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#CBD5E1]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    required
                    className="w-full rounded-xl bg-[#080B16] border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 leading-relaxed">
                {error}
              </div>
            )}

            {notice && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200 leading-relaxed">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>
          </form>

          {/* Local Demonstration Mode */}
          <div className="pt-4 border-t border-white/10 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#22D3EE]">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Instant Preview · Local Demonstration Mode</span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Explore all SENTRA workflows locally with sample contacts,
              journeys, and scenarios saved only in your browser.
            </p>
            <button
              type="button"
              onClick={onEnterDemoMode}
              className="w-full py-2.5 rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 hover:bg-[#22D3EE]/20 text-[#22D3EE] text-xs font-semibold transition-colors cursor-pointer"
            >
              Enter Local Demonstration Mode
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

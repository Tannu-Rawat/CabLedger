import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Loader2, Info } from 'lucide-react';
import type { AuthUser } from '../types';
import { isFirebaseConfigured } from '../services/firebase';
import {
  getLocalOwnerEmailHint,
  hasLocalOwnerSetup,
  setupLocalOwner,
  signInOwner,
} from '../services/authService';

interface LoginProps {
  onLoginSuccess: (user: AuthUser) => void;
}

export function Login({ onLoginSuccess }: LoginProps) {
  const needsLocalSetup = !isFirebaseConfigured && !hasLocalOwnerSetup();

  const [email, setEmail] = useState(() => (!isFirebaseConfigured ? getLocalOwnerEmailHint() : ''));
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (needsLocalSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const user = needsLocalSetup
        ? await setupLocalOwner(email, password)
        : await signInOwner(email, password);
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#f4f6f9]">
      {/* Top Navy Brand Header */}
      <div
        className="bg-[#0f2744] px-5 pb-12 text-center text-white"
        style={{ paddingTop: 'max(2.75rem, env(safe-area-inset-top))' }}
      >
        <div className="mx-auto mb-3.5 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/25 bg-[#0f2744] shadow-lg">
          <img
            src="/icons/icon-192.png"
            alt="Vikram Easy Cabs logo"
            className="h-full w-full object-cover"
          />
        </div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">
          VIKRAM EASY CABS
        </h1>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
          Taxi Tourist Service
        </p>
      </div>

      {/* Login Card */}
      <div className="mx-auto -mt-7 w-full max-w-md flex-1 px-4 pb-8">
        <div className="card-surface p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0f2744]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 leading-tight">
                {needsLocalSetup ? 'Set Up Owner Access' : 'Owner Sign In'}
              </h2>
              <p className="text-xs text-slate-500">
                {needsLocalSetup
                  ? 'Create your local owner password for this device'
                  : 'Authorised access only • No public sign-up'}
              </p>
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-xs text-[#0f2744]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563eb]" />
              <p className="leading-relaxed">
                <strong>Local Device Mode:</strong> Firebase keys are not configured yet. Bills are
                saved securely in this browser. Add <code className="font-mono">VITE_FIREBASE_*</code>{' '}
                variables in <code className="font-mono">.env</code> to sync with Cloud Firestore.
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Owner Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@vikrameasycabs.in"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={needsLocalSetup ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsLocalSetup ? 'Choose at least 6 characters' : 'Enter password'}
                  className="input-field pl-10 pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 active:bg-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {needsLocalSetup && (
              <div>
                <label
                  htmlFor="login-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input-field pl-10"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              id="btn-login-submit"
              disabled={loading}
              className="touch-btn mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f2744] px-4 text-[15px] font-bold text-white shadow-sm active:bg-[#16375f] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Signing in...
                </>
              ) : needsLocalSetup ? (
                'Save & Open Billing App'
              ) : (
                'Sign In to Dashboard'
              )}
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Vikram Easy Cabs • Mobile Billing System
        </p>
      </div>
    </div>
  );
}

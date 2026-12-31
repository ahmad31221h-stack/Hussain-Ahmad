import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Lang } from '../lib/i18n';
import {
  AdminAuthSessionResponse,
  AdminAuthStatus,
  getAdminAuthStatus,
  loginAdminCredentials,
  setupAdminCredentials,
} from '../services/adminAuthService';

interface AdminAuthGateProps {
  mode: 'modal' | 'fullscreen';
  lang: Lang;
  isGoogleSignedIn?: boolean;
  googleEmail?: string | null;
  onUnlocked: (session: AdminAuthSessionResponse) => void;
  onGoogleSignIn?: () => Promise<void> | void;
  onCancel?: () => void;
  onSignOut?: () => void;
  brandName?: string;
}

export function AdminAuthGate({
  mode,
  lang,
  isGoogleSignedIn = false,
  googleEmail,
  onUnlocked,
  onGoogleSignIn,
  onCancel,
  onSignOut,
  brandName = 'MesaPro Admin',
}: AdminAuthGateProps) {
  const isBn = lang === 'bn';
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [adminName, setAdminName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      setLoadingStatus(true);
      try {
        const next = await getAdminAuthStatus();
        if (active) setStatus(next);
      } catch {
        if (active) {
          setStatus({
            mode: 'local',
            configured: false,
            envOverride: false,
            unlocked: false,
            adminName: null,
            updatedAt: null,
            minPasswordLength: 8,
          });
        }
      } finally {
        if (active) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const activeMode = status?.mode || 'local';
  const isSetupMode = Boolean(status && !status.configured);
  const minLen = status?.minPasswordLength || 8;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = adminName.trim();
    if (trimmedName.length < 2) {
      setError(
        isBn
          ? 'কমপক্ষে ২ অক্ষরের অ্যাডমিন নাম লিখুন।'
          : 'Please enter an admin name (at least 2 characters).'
      );
      return;
    }

    if (isSetupMode) {
      if (password.length < minLen) {
        setError(
          isBn
            ? `পাসওয়ার্ড কমপক্ষে ${minLen} অক্ষরের হতে হবে।`
            : `Password must be at least ${minLen} characters.`
        );
        return;
      }
      if (password !== confirmPassword) {
        setError(isBn ? 'দুটি পাসওয়ার্ড এক হয়নি।' : 'Passwords do not match.');
        return;
      }
    } else if (!password) {
      setError(isBn ? 'পাসওয়ার্ড লিখুন।' : 'Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      const session = isSetupMode
        ? await setupAdminCredentials({
            adminName: trimmedName,
            password,
            mode: activeMode,
          })
        : await loginAdminCredentials({
            adminName: trimmedName,
            password,
            mode: activeMode,
          });
      setPassword('');
      setConfirmPassword('');
      onUnlocked(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'লগইন ব্যর্থ হয়েছে।'
            : 'Authentication failed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const card = (
    <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#06246e] via-[#0A3B7A] to-[#0057C2] px-6 py-5 text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight truncate">
              {isSetupMode
                ? isBn
                  ? 'অ্যাডমিন নাম ও পাসওয়ার্ড তৈরি করুন'
                  : 'Set Up Admin Login'
                : isBn
                  ? 'অ্যাডমিন লগইন'
                  : 'Admin Login'}
            </h2>
            <p className="text-[11px] text-blue-100/90 truncate mt-0.5">{brandName}</p>
          </div>
        </div>
        {onCancel && mode === 'modal' && (
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-6 space-y-4">
        {loadingStatus ? (
          <div className="py-8 text-center">
            <div className="w-7 h-7 rounded-full border-2 border-[#0057C2] border-t-transparent animate-spin mx-auto" />
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {isBn ? 'লোড হচ্ছে...' : 'Loading...'}
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isSetupMode
                ? isBn
                  ? 'প্রথমবার অ্যাডমিন সেটআপ: আপনার পছন্দের নাম ও পাসওয়ার্ড দিন—পরবর্তীতে Settings থেকে যেকোনো সময় পরিবর্তন করতে পারবেন।'
                  : 'First-time setup: create your own Admin Name and Password. You can change both anytime inside Settings.'
                : isGoogleSignedIn && googleEmail
                  ? isBn
                    ? `ড্যাশবোর্ডে প্রবেশ করতে আপনার অ্যাডমিন নাম ও পাসওয়ার্ড লিখুন।`
                    : `Enter your Admin Name and Password to unlock the panel.`
                  : isBn
                    ? 'অ্যাডমিন প্যানেলে প্রবেশ করতে আপনার অ্যাডমিন নাম ও পাসওয়ার্ড লিখুন।'
                    : 'Enter your Admin Name and Password to access the management dashboard.'}
            </p>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isBn ? 'অ্যাডমিন নাম' : 'Admin Name'}
              </span>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoComplete="username"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder={isBn ? 'যেমন: Admin বা আপনার নাম' : 'e.g. Admin'}
                  className="w-full h-10 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isBn ? 'অ্যাডমিন পাসওয়ার্ড' : 'Admin Password'}
              </span>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isSetupMode
                      ? isBn
                        ? `কমপক্ষে ${minLen} অক্ষর`
                        : `Minimum ${minLen} characters`
                      : isBn
                        ? 'পাসওয়ার্ড লিখুন'
                        : 'Enter password'
                  }
                  className="w-full h-10 pl-9 pr-10 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            {isSetupMode && (
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {isBn ? 'পাসওয়ার্ড পুনরায় লিখুন' : 'Confirm Password'}
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={isBn ? 'আবার পাসওয়ার্ড দিন' : 'Re-enter password'}
                    className="w-full h-10 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                    required
                  />
                </div>
              </label>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#0057C2] hover:bg-[#00449E] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {busy
                ? isBn
                  ? 'যাচাই হচ্ছে...'
                  : 'Verifying...'
                : isSetupMode
                  ? isBn
                    ? 'সেটআপ ও প্রবেশ করুন'
                    : 'Save & Unlock Admin'
                  : isBn
                    ? 'লগইন করুন'
                    : 'Unlock Admin Panel'}
            </button>

            {!isGoogleSignedIn && onGoogleSignIn && (
              <div className="pt-1 space-y-2">
                <div className="relative flex items-center justify-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                  <span className="absolute bg-white dark:bg-slate-900 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {isBn ? 'অথবা লাইভ সিঙ্ক' : 'Or Live Cloud'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setError('');
                    setBusy(true);
                    try {
                      await onGoogleSignIn();
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : isBn
                            ? 'Google সাইন-ইন ব্যর্থ হয়েছে।'
                            : 'Google sign-in failed.'
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700/80 disabled:opacity-60 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0057C2] dark:text-sky-400" />
                  {isBn
                    ? 'Google অ্যাডমিন দিয়ে লাইভ ডেটাবেস সংযুক্ত করুন'
                    : 'Connect Live Database (Google)'}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {isBn ? 'পোর্টালে ফিরে যান' : 'Back to Portal'}
                </button>
              )}
              {isGoogleSignedIn && onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {isBn ? 'সাইন আউট' : 'Sign Out'}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EDF3FA] dark:bg-slate-950 flex items-center justify-center p-4">
      {card}
    </div>
  );
}

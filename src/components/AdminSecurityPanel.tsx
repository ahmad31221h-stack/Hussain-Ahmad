import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Lang } from '../lib/i18n';
import { getAdminPortalUrl, getWorkerFormUrl } from '../lib/publicUrls';
import {
  AdminAuthSessionResponse,
  AdminAuthStatus,
  changeAdminCredentials,
  getAdminAuthStatus,
} from '../services/adminAuthService';

interface AdminSecurityPanelProps {
  lang: Lang;
  adminToken: string | null;
  currentAdminName: string | null;
  onSessionUpdated: (session: AdminAuthSessionResponse) => void;
  onLockNow: () => void;
}

export function AdminSecurityPanel({
  lang,
  adminToken,
  currentAdminName,
  onSessionUpdated,
  onLockNow,
}: AdminSecurityPanelProps) {
  const isBn = lang === 'bn';
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const [newAdminName, setNewAdminName] = useState(currentAdminName || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copiedLink, setCopiedLink] = useState<'none' | 'admin' | 'worker'>('none');

  const adminLoginUrl = getAdminPortalUrl();
  const workerQrUrl = getWorkerFormUrl();

  const handleCopyUrl = async (url: string, which: 'admin' | 'worker') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(which);
      window.setTimeout(() => setCopiedLink('none'), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    setNewAdminName(currentAdminName || '');
  }, [currentAdminName]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await getAdminAuthStatus(adminToken);
        if (active) {
          setStatus(res);
          if (res.adminName) {
            setNewAdminName(res.adminName);
          }
        }
      } catch {
        // leave default display state
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [adminToken]);

  const minLen = status?.minPasswordLength || 8;
  const envOverride = Boolean(status?.envOverride);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!adminToken) {
      setError(
        isBn
          ? 'অ্যাডমিন সেশন পাওয়া যায়নি। অনুগ্রহ করে আবার লগইন করুন।'
          : 'Admin session is locked. Please unlock again to make changes.'
      );
      return;
    }

    const trimmedName = newAdminName.trim();
    if (trimmedName.length < 2) {
      setError(
        isBn
          ? 'অ্যাডমিন নাম কমপক্ষে ২ অক্ষরের হতে হবে।'
          : 'Admin name must be at least 2 characters.'
      );
      return;
    }

    if (!currentPassword) {
      setError(
        isBn
          ? 'পরিবর্তন নিশ্চিত করতে বর্তমান পাসওয়ার্ড দিন।'
          : 'Please enter your current password to confirm.'
      );
      return;
    }

    if (newPassword) {
      if (newPassword.length < minLen) {
        setError(
          isBn
            ? `নতুন পাসওয়ার্ড কমপক্ষে ${minLen} অক্ষরের হতে হবে।`
            : `New password must be at least ${minLen} characters.`
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        setError(
          isBn ? 'নতুন পাসওয়ার্ড দুটি এক হয়নি।' : 'New passwords do not match.'
        );
        return;
      }
    }

    setBusy(true);
    try {
      const activeMode = status?.mode || (adminToken.startsWith('loc_') ? 'local' : 'server');
      const updated = await changeAdminCredentials({
        mode: activeMode,
        token: adminToken,
        currentPassword,
        newAdminName: trimmedName,
        newPassword: newPassword || undefined,
      });
      onSessionUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              adminName: updated.adminName,
              updatedAt: updated.updatedAt || prev.updatedAt,
            }
          : prev
      );
      setNotice(
        isBn
          ? newPassword
            ? 'অ্যাডমিন নাম ও পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।'
            : 'অ্যাডমিন নাম সফলভাবে পরিবর্তন হয়েছে।'
          : newPassword
            ? 'Admin name and password updated successfully.'
            : 'Admin name updated successfully.'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isBn
            ? 'তথ্য আপডেট করা যায়নি।'
            : 'Failed to update admin credentials.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
      {/* Change Admin Name & Password Card */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-blue-500/15 text-blue-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                {isBn ? 'অ্যাডমিন নাম ও পাসওয়ার্ড পরিবর্তন' : 'Change Admin Name & Password'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {isBn
                  ? 'লগইন নাম ও গোপন পাসওয়ার্ড যেকোনো সময় আপডেট করুন'
                  : 'Update your sign-in name and password anytime'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPasswords((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
          >
            {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showPasswords ? (isBn ? 'লুকান' : 'Hide') : isBn ? 'দেখুন' : 'Show'}
          </button>
        </div>

        {envOverride && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {isBn
                ? 'বর্তমানে এনভায়রনমেন্ট সিক্রেট (ADMIN_USERNAME / ADMIN_PASSWORD) চালু আছে। পাসওয়ার্ড বদলাতে Settings → Secrets থেকে আপডেট করুন।'
                : 'Admin login is currently managed by environment secrets (ADMIN_USERNAME / ADMIN_PASSWORD). Update them in Settings → Secrets to change permanently.'}
            </span>
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3.5">
          <label className="block">
            <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {isBn ? 'অ্যাডমিন নাম' : 'Admin Name'}
            </span>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoComplete="username"
                disabled={envOverride || loading}
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder={isBn ? 'নতুন অ্যাডমিন নাম লিখুন' : 'Enter admin name'}
                className="w-full h-9 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 disabled:opacity-60"
                required
              />
            </div>
          </label>

          <label className="block">
            <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {isBn ? 'বর্তমান পাসওয়ার্ড *' : 'Current Password *'}
            </span>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                disabled={envOverride || loading}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder={isBn ? 'বর্তমান পাসওয়ার্ড দিন' : 'Enter current password'}
                className="w-full h-9 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 disabled:opacity-60"
                required
              />
            </div>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {isBn ? 'নতুন পাসওয়ার্ড (ঐচ্ছিক)' : 'New Password (optional)'}
              </span>
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={envOverride || loading}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={
                  isBn ? `কমপক্ষে ${minLen} অক্ষর` : `Min ${minLen} characters`
                }
                className="w-full h-9 px-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 disabled:opacity-60"
              />
            </label>

            <label className="block">
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {isBn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
              </span>
              <input
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={envOverride || loading}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={isBn ? 'আবার লিখুন' : 'Re-enter new password'}
                className="w-full h-9 px-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 disabled:opacity-60"
              />
            </label>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-end gap-2 mt-auto">
          <button
            type="submit"
            disabled={busy || envOverride || loading}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            {busy
              ? isBn
                ? 'আপডেট হচ্ছে...'
                : 'Updating...'
              : isBn
                ? 'নাম / পাসওয়ার্ড সেভ করুন'
                : 'Update Credentials'}
          </button>
        </div>
      </form>

      {/* Security Summary & Quick Lock Card */}
      <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'অ্যাডমিন নিরাপত্তা তথ্য' : 'Security & Session Control'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isBn ? 'ডবল-লেয়ার প্রোটেকশন সক্রিয় আছে' : 'Two-step admin protection is active'}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">
              {isBn ? 'বর্তমান অ্যাডমিন নাম' : 'Active Admin Name'}
            </span>
            <span className="font-bold text-slate-900 dark:text-white truncate">
              {currentAdminName || status?.adminName || '—'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">
              {isBn ? 'পাসওয়ার্ড সংরক্ষণ' : 'Credential Source'}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {envOverride
                ? 'Environment Secrets'
                : status?.mode === 'local'
                  ? isBn
                    ? 'এনক্রিপ্টেড (এই ডিভাইস)'
                    : 'Encrypted (This Device)'
                  : isBn
                    ? 'সার্ভার এনক্রিপ্টেড (Settings)'
                    : 'Server Encrypted (Settings)'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-800/60 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#0A3B7A] dark:text-sky-300">
                  {isBn ? 'অ্যাডমিন লগইন লিংক (মূল লিংক)' : 'Admin Login Link (Main URL)'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl(adminLoginUrl, 'admin')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-[#0A3B7A] dark:text-sky-300 hover:bg-blue-50 dark:hover:bg-slate-800 shrink-0"
                >
                  {copiedLink === 'admin' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      {isBn ? 'কপি হয়েছে' : 'Copied'}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      {isBn ? 'কপি' : 'Copy'}
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] font-mono text-slate-700 dark:text-slate-200 break-all">
                {adminLoginUrl}
              </p>
            </div>

            <div className="pt-2 border-t border-blue-200/60 dark:border-blue-800/50 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {isBn ? 'লেবারদের QR ফর্ম লিংক' : 'Worker QR Form Link'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl(workerQrUrl, 'worker')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800 shrink-0"
                >
                  {copiedLink === 'worker' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      {isBn ? 'কপি হয়েছে' : 'Copied'}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      {isBn ? 'কপি' : 'Copy'}
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] font-mono text-slate-700 dark:text-slate-200 break-all">
                {workerQrUrl}
              </p>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 px-0.5">
            {status?.mode === 'local'
              ? isBn
                ? 'মূল লিংক দিয়ে সরাসরি অ্যাডমিন লগইন খুলবে। আর QR স্ক্যান লিংক দিয়ে লেবাররা কোনো Admin বাটন ছাড়াই সরাসরি রুলস ও ৪টি অপশন পাবে।'
                : 'The main URL opens Admin Login directly. Workers scanning the QR link only see the illustrated rules and 4 options with no Admin button.'
              : isBn
                ? 'নিরাপত্তার জন্য পাসওয়ার্ড কখনো ব্রাউজারে সেভ থাকে না—সার্ভারে এনক্রিপ্টেড অবস্থায় যাচাই হয়। শেয়ার করা ডিভাইস ছেড়ে যাওয়ার আগে লক করে রাখুন।'
                : 'Your password is never stored in the browser and is always verified securely on the server. Lock the panel before stepping away from a shared kitchen tablet.'}
          </p>
        </div>

        <div className="mt-auto pt-2 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onLockNow}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-rose-600 dark:hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            {isBn ? 'এখনই অ্যাডমিন লক করুন' : 'Lock Admin Panel Now'}
          </button>
        </div>
      </div>
    </div>
  );
}

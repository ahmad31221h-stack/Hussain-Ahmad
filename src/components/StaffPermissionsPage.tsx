import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import {
  deleteAdminMember,
  listAdminMembers,
  listUsersDirectory,
  saveAdminMember,
  UserDirectoryEntry,
} from '../services/cateringService';
import { AdminMember, BOOTSTRAP_ADMIN_EMAIL } from '../types/catering';

interface StaffPermissionsPageProps {
  lang: Lang;
  isAdmin: boolean;
  isLocalMode?: boolean;
  embedded?: boolean;
}

const ROLE_MATRIX: {
  role: AdminMember['role'];
  title: string;
  desc: string;
}[] = [
  {
    role: 'super_admin',
    title: 'Super Admin',
    desc: 'Full control over workers, approvals, packages, payments, kitchen stock, reports, and staff permissions.',
  },
  {
    role: 'admin',
    title: 'Admin',
    desc: 'Manage workers, approvals, subscriptions, packages, payments, stock, reports, and staff assignments.',
  },
  {
    role: 'manager',
    title: 'Manager',
    desc: 'Review applications, manage workers/subscriptions, edit packages, record payments, and adjust stock.',
  },
  {
    role: 'distributor',
    title: 'QR Distributor',
    desc: 'Operate QR Meal Scanner, view eligible workers, log daily meals, and view attendance/stock levels.',
  },
];

export function StaffPermissionsPage({
  lang,
  isAdmin,
  isLocalMode = false,
  embedded = false,
}: StaffPermissionsPageProps) {
  const isBn = lang === 'bn';
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [users, setUsers] = useState<UserDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const [uid, setUid] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<AdminMember['role']>('manager');
  const [active, setActive] = useState(true);
  const [isNew, setIsNew] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [m, u] = await Promise.all([
        listAdminMembers(),
        listUsersDirectory().catch(() => []),
      ]);
      setMembers(m);
      setUsers(u);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin && !isLocalMode) {
      void loadAll();
    }
  }, [isAdmin, isLocalMode]);

  const handleSelectUser = (selectedUid: string) => {
    const found = users.find((u) => u.uid === selectedUid);
    if (found) {
      setUid(found.uid);
      setEmail(found.email);
      setDisplayName(found.displayName);
      setIsNew(!members.some((m) => m.uid === found.uid));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await saveAdminMember({ uid, email, displayName, role, active, isNew });
      setNotice(
        isBn
          ? `${displayName}-এর রোল (${role}) সংরক্ষিত হয়েছে।`
          : `Saved ${role.replace('_', ' ')} permissions for ${displayName}.`
      );
      setUid('');
      setEmail('');
      setDisplayName('');
      setRole('manager');
      setActive(true);
      setIsNew(true);
      await loadAll();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (m: AdminMember) => {
    setBusy(true);
    setError('');
    try {
      await saveAdminMember({
        uid: m.uid,
        email: m.email,
        displayName: m.displayName,
        role: m.role,
        active: !m.active,
        isNew: false,
      });
      await loadAll();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (targetUid: string) => {
    setBusy(true);
    setError('');
    try {
      await deleteAdminMember(targetUid);
      setNotice('Staff permission removed.');
      await loadAll();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-600 dark:text-slate-400">
        Only Super Admins and Admins can manage staff permissions.
      </div>
    );
  }

  if (isLocalMode) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-2">
        <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
          <ShieldCheck className="w-4 h-4 text-[#0057C2] dark:text-sky-400" />
          <span>{isBn ? 'লোকাল অ্যাডমিন মোড চালু আছে' : 'Standalone Local Admin Mode'}</span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {isBn
            ? 'এই সাইটটি এখন সরাসরি আপনার ব্রাউজারে অ্যাডমিন নাম ও পাসওয়ার্ড দিয়ে চলছে। নিজের নাম ও পাসওয়ার্ড পরিবর্তন করতে বাম পাশের Admin Security সেকশনে যান।'
            : 'This portal is running directly on this device with Admin Name & Password login. To change your Admin Name or Password, open the Admin Security tab.'}
        </p>
      </div>
    );
  }

  return (
    <div className={embedded ? 'space-y-4' : 'space-y-6'}>
      {!embedded && (
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'স্টাফ ও অ্যাডমিন পারমিশন (RBAC)' : 'Staff & Admin Permissions'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'অ্যাডমিন, ম্যানেজার এবং QR ডিস্ট্রিবিউটরদের রোল ও অ্যাক্সেস নিয়ন্ত্রণ করুন।'
              : 'Assign verified staff roles and manage live database access permissions.'}
          </p>
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Role Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {ROLE_MATRIX.map((r) => (
          <div key={r.role} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {r.title}
            </p>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{r.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Add / Update Staff Form */}
        <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            {isNew
              ? isBn
                ? 'নতুন স্টাফ রোল যুক্ত করুন'
                : 'Assign Staff Role'
              : isBn
                ? 'রোল আপডেট করুন'
                : 'Update Staff Role'}
          </h2>

          {users.length > 0 && (
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Quick-pick signed-in user
              </span>
              <select
                value=""
                onChange={(e) => handleSelectUser(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                <option value="">Select user account...</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.displayName} ({u.email})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Firebase User UID *</span>
            <input
              type="text"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="Paste user UID"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Display Name *</span>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Full name"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Email *</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@company.com"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Permission Role *</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminMember['role'])}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
            >
              <option value="distributor">QR Distributor</option>
              <option value="manager">Manager</option>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            Role active (immediately grants access)
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-60"
          >
            {isNew ? 'Save Permission' : 'Update Permission'}
          </button>
        </form>

        {/* Active RBAC List */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isBn ? 'অনুমোদিত অ্যাডমিন ও স্টাফ তালিকা' : 'Assigned Staff & Admin Accounts'}
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {members.length + 1} accounts
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {/* Bootstrapped Primary Owner */}
            <div className="px-6 py-4 flex items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-800/60">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Primary Owner (Bootstrap)</p>
                <p className="text-xs font-mono text-slate-600 dark:text-slate-400 truncate">{BOOTSTRAP_ADMIN_EMAIL}</p>
              </div>
              <span className="text-xs font-semibold text-teal-800 dark:text-teal-300 whitespace-nowrap">
                Super Admin · Protected
              </span>
            </div>

            {loading ? (
              <p className="px-6 py-8 text-xs text-slate-500 dark:text-slate-400">Loading staff list...</p>
            ) : members.length === 0 ? (
              <p className="px-6 py-8 text-xs text-slate-500 dark:text-slate-400">
                No additional staff accounts assigned yet. Select a signed-in user or enter a Firebase UID on the left.
              </p>
            ) : (
              members.map((m) => (
                <div
                  key={m.uid}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{m.displayName}</p>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                      {m.email} · {m.uid.slice(0, 12)}…
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-xs">
                    <span className="font-semibold capitalize text-slate-800 dark:text-slate-200">
                      {m.role.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleActive(m)}
                      className={`font-medium ${
                        m.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {m.active ? 'Active' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUid(m.uid);
                        setEmail(m.email);
                        setDisplayName(m.displayName);
                        setRole(m.role);
                        setActive(m.active);
                        setIsNew(false);
                      }}
                      className="text-teal-700 dark:text-teal-400 hover:text-teal-900 font-medium"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemove(m.uid)}
                      className="text-rose-600 hover:text-rose-800"
                      aria-label={`Remove ${m.displayName}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

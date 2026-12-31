import React, { useEffect, useState } from 'react';
import {
  Bell,
  ClipboardList,
  Database,
  ExternalLink,
  Lock,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sliders,
  Sun,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import {
  sanitizeAppSettings,
  saveAppSettings,
  writeCachedAppSettings,
} from '../services/cateringService';
import {
  AppSettings,
  DEFAULT_APP_SETTINGS,
  KitchenConfig,
  PaymentMethod,
} from '../types/catering';
import { AdminAuthSessionResponse } from '../services/adminAuthService';
import { AdminSecurityPanel } from './AdminSecurityPanel';
import { MealRequestsAdminPage } from './MealRequestsAdminPage';
import { PWAInstallButton } from './PWAInstallButton';
import { StaffPermissionsPage } from './StaffPermissionsPage';

type SettingsSection =
  | 'form'
  | 'general'
  | 'meals'
  | 'billing'
  | 'alerts'
  | 'staff'
  | 'security'
  | 'system';

interface SettingsPageProps {
  lang: Lang;
  theme: 'light' | 'dark';
  settings: AppSettings;
  kitchenConfig: KitchenConfig | null;
  isAdmin: boolean;
  canManage: boolean;
  isDemoActive: boolean;
  isLocalMode?: boolean;
  adminToken: string | null;
  adminDisplayName: string | null;
  onAdminSessionUpdated: (session: AdminAuthSessionResponse) => void;
  onLockAdmin: () => void;
  onSettingsChange: (next: AppSettings) => void;
  onKitchenConfigSaved: (next: KitchenConfig) => void;
  onOpenMealRequestForm: () => void;
  onSetTheme: (next: 'light' | 'dark') => void;
  onSetLang: (next: Lang) => void;
  onToggleDemo: () => void;
  onSyncCounters: () => void;
  onSeedCatalog: () => void;
  onNavigate: (tab: string) => void;
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  desc?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-50 ${
        checked
          ? 'bg-blue-50/70 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">{label}</p>
        {desc && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            {desc}
          </p>
        )}
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
            checked ? 'translate-x-4' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsPage({
  lang,
  theme,
  settings,
  kitchenConfig,
  isAdmin,
  canManage,
  isDemoActive,
  isLocalMode = false,
  adminToken,
  adminDisplayName,
  onAdminSessionUpdated,
  onLockAdmin,
  onSettingsChange,
  onKitchenConfigSaved,
  onOpenMealRequestForm,
  onSetTheme,
  onSetLang,
  onToggleDemo,
  onSyncCounters,
  onSeedCatalog,
  onNavigate,
}: SettingsPageProps) {
  const isBn = lang === 'bn';
  const [section, setSection] = useState<SettingsSection>('general');
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<AppSettings>(() => sanitizeAppSettings(settings));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dirty) {
      setDraft(sanitizeAppSettings(settings));
    }
  }, [settings, dirty]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const updateDraft = (patch: Partial<AppSettings>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const clean = sanitizeAppSettings(draft);
      if (isDemoActive || isLocalMode) {
        writeCachedAppSettings(clean);
        onSettingsChange(clean);
        setDraft(clean);
        setDirty(false);
        setNotice(
          isBn
            ? 'এই ডিভাইসে সেটিংস সফলভাবে সংরক্ষিত হয়েছে।'
            : 'Settings saved locally on this device.'
        );
      } else {
        const saved = await saveAppSettings(clean);
        onSettingsChange(saved);
        setDraft(saved);
        setDirty(false);
        setNotice(
          isBn
            ? 'সব সেটিংস ডাটাবেসে সফলভাবে সংরক্ষিত হয়েছে।'
            : 'All settings saved to database.'
        );
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setDraft(sanitizeAppSettings(DEFAULT_APP_SETTINGS));
    setDirty(true);
    setNotice(
      isBn
        ? 'ডিফল্ট সেটিংস লোড হয়েছে—সংরক্ষণ করতে Save চাপুন।'
        : 'Default settings loaded — click Save Changes to apply.'
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesapro-settings-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{
    id: SettingsSection;
    label: string;
    hint: string;
    icon: typeof Settings;
    iconBox: string;
    badge?: string;
  }> = [
    {
      id: 'general',
      label: isBn ? 'সাধারণ সেটিংস' : 'General Settings',
      hint: isBn ? 'ব্র্যান্ড, ভাষা ও থিম' : 'Brand, language & theme',
      icon: Settings,
      iconBox:
        'bg-sky-500/15 text-sky-600 dark:bg-sky-500/15 dark:text-cyan-300',
    },
    {
      id: 'form',
      label: isBn ? 'কিচেন মিল ফর্ম' : 'Kitchen Meal Form',
      hint: isBn ? 'ফর্ম, আবেদন ও দাম' : 'Form, prices & requests',
      icon: ClipboardList,
      iconBox:
        'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300',
      badge: kitchenConfig
        ? kitchenConfig.formEnabled
          ? isBn
            ? 'চালু'
            : 'ON'
          : isBn
            ? 'বন্ধ'
            : 'OFF'
        : isBn
          ? 'সেট'
          : 'SET',
    },
    {
      id: 'meals',
      label: isBn ? 'মিল ও কাউন্টার' : 'Meal & Counter',
      hint: isBn ? 'সময়সূচি ও প্রক্সি নিয়ম' : 'Serving hours & proxy rules',
      icon: Utensils,
      iconBox:
        'bg-amber-500/15 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300',
    },
    {
      id: 'billing',
      label: isBn ? 'অনুমোদন ও বিলিং' : 'Approvals & Billing',
      hint: isBn ? 'পেমেন্ট ও রসিদ ডিফল্ট' : 'Payments, receipts & dues',
      icon: Wallet,
      iconBox:
        'bg-rose-500/15 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300',
    },
    {
      id: 'alerts',
      label: isBn ? 'অ্যালার্ট ও শর্টকাট' : 'Alerts & Shortcuts',
      hint: isBn ? 'রিমাইন্ডার ও দ্রুত লিংক' : 'Badges & quick links',
      icon: Bell,
      iconBox:
        'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300',
    },
    {
      id: 'staff',
      label: isBn ? 'স্টাফ ও রোল' : 'Staff & Roles',
      hint: isBn ? 'অ্যাডমিন ও পারমিশন' : 'Admin & team permissions',
      icon: ShieldCheck,
      iconBox:
        'bg-cyan-500/15 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-300',
    },
    {
      id: 'security',
      label: isBn ? 'অ্যাডমিন পাসওয়ার্ড' : 'Admin Security',
      hint: isBn ? 'নাম, পাসওয়ার্ড ও লক' : 'Name, password & lock',
      icon: Lock,
      iconBox:
        'bg-blue-500/15 text-blue-600 dark:bg-blue-500/15 dark:text-sky-300',
    },
    {
      id: 'system',
      label: isBn ? 'সিস্টেম ও ডেটা' : 'System & Data',
      hint: isBn ? 'ব্যাকআপ, সিঙ্ক ও ডেমো' : 'Backup, sync & demo mode',
      icon: Database,
      iconBox:
        'bg-fuchsia-500/15 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-300',
    },
  ];

  const handleSelectSection = (next: SettingsSection) => {
    setSection(next);
    if (window.innerWidth < 1024) {
      window.setTimeout(() => {
        contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sidebar Categories + Active Settings Panel */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <aside className="w-full lg:w-[272px] xl:w-[288px] shrink-0 bg-white dark:bg-[#0d1f42] border border-slate-200 dark:border-blue-800/50 rounded-2xl p-3 shadow-sm">
          <p className="px-2.5 pt-1 pb-2.5 text-xs font-bold tracking-wide text-slate-500 dark:text-slate-300/90">
            {isBn ? 'সেটিংস ক্যাটাগরি' : 'Settings Categories'}
          </p>
          <nav className="space-y-1.5" aria-label={isBn ? 'সেটিংস ক্যাটাগরি' : 'Settings Categories'}>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              const isBadgeOn = Boolean(kitchenConfig?.formEnabled);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSection(tab.id)}
                  className={`relative w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all cursor-pointer ${
                    active
                      ? 'bg-sky-50/90 dark:bg-blue-900/45 border border-sky-200 dark:border-sky-400/25 shadow-sm'
                      : 'border border-transparent hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute -left-[3px] top-1/2 -translate-y-1/2 w-[3.5px] h-9 rounded-full bg-cyan-500 dark:bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.75)]"
                    />
                  )}
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tab.iconBox}`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p
                        className={`text-[13px] font-bold leading-tight truncate ${
                          active
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {tab.label}
                      </p>
                      {tab.badge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                            isBadgeOn
                              ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : !kitchenConfig
                                ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] leading-snug truncate mt-0.5 ${
                        active
                          ? 'text-slate-600 dark:text-slate-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {tab.hint}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </aside>

        <div ref={contentRef} className="w-full flex-1 min-w-0 space-y-4 scroll-mt-20">
          {/* 1. FORM — AL WAFA STER Kitchen Meal Request Form ONLY */}
          {section === 'form' && (
        <MealRequestsAdminPage
          config={kitchenConfig}
          isAdmin={isAdmin}
          canManage={canManage}
          isLocalMode={isLocalMode}
          onConfigSaved={onKitchenConfigSaved}
          onOpenPublicForm={onOpenMealRequestForm}
          embedded
        />
      )}

      {/* 2. GENERAL SETTINGS */}
      {section === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'প্রতিষ্ঠান ও যোগাযোগের তথ্য' : 'Organization & Contact'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_120px] gap-3.5 items-end">
              <label className="block min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5 whitespace-nowrap">
                  {isBn ? 'ব্র্যান্ড / মেসের নাম' : 'Brand / Mess Name'}
                </span>
                <input
                  type="text"
                  value={draft.brandName}
                  onChange={(e) => updateDraft({ brandName: e.target.value })}
                  className="w-full h-9 px-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                />
              </label>
              <label className="block min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5 whitespace-nowrap">
                  {isBn ? 'কারেন্সি' : 'Currency Code'}
                </span>
                <input
                  type="text"
                  value={draft.currency}
                  onChange={(e) => updateDraft({ currency: e.target.value })}
                  className="w-full h-9 px-3 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                />
              </label>
              <label className="block sm:col-span-2 min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {isBn ? 'ক্যাম্প / শাখার ঠিকানা' : 'Camp / Branch Location'}
                </span>
                <input
                  type="text"
                  value={draft.campLocation}
                  onChange={(e) => updateDraft({ campLocation: e.target.value })}
                  className="w-full h-9 px-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                />
              </label>
              <label className="block sm:col-span-2 min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {isBn ? 'সাপোর্ট ফোন / WhatsApp (ফর্মে দেখাবে)' : 'Support Phone / WhatsApp'}
                </span>
                <input
                  type="text"
                  value={draft.supportContact}
                  onChange={(e) => updateDraft({ supportContact: e.target.value })}
                  className="w-full h-9 px-3 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                />
              </label>
            </div>
          </div>

          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'ভাষা ও ডিসপ্লে' : 'Language & Display'}
            </h2>
            <div className="space-y-3.5 flex-1 flex flex-col">
              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {isBn ? 'থিম মোড' : 'Appearance'}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSetTheme('light')}
                    className={`h-9 flex items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                      theme === 'light'
                        ? 'bg-amber-50 border-amber-400 text-amber-900'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    {isBn ? 'লাইট থিম' : 'Light Mode'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTheme('dark')}
                    className={`h-9 flex items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors ${
                      theme === 'dark'
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    {isBn ? 'ডার্ক থিম' : 'Dark Mode'}
                  </button>
                </div>
              </div>
              <div>
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {isBn ? 'ভাষা নির্বাচন' : 'Language'}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['en', 'bn'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        onSetLang(code);
                        updateDraft({ defaultLang: code });
                      }}
                      className={`h-9 rounded-lg border text-xs font-semibold transition-colors ${
                        lang === code
                          ? 'bg-slate-900 dark:bg-sky-500 text-white border-slate-900 dark:border-sky-500'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {code === 'en' ? 'English' : 'বাংলা'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-auto empty:hidden pt-1">
                <PWAInstallButton />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. MEAL & COUNTER SETTINGS */}
      {section === 'meals' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'খাবারের সময়সূচি' : 'Daily Meal Windows'}
            </h2>
            <div className="space-y-3">
              {[
                { label: isBn ? 'সকালের নাস্তা (Breakfast)' : 'Breakfast', sKey: 'breakfastStart' as const, eKey: 'breakfastEnd' as const },
                { label: isBn ? 'দুপুরের খাবার (Lunch)' : 'Lunch', sKey: 'lunchStart' as const, eKey: 'lunchEnd' as const },
                { label: isBn ? 'রাতের খাবার (Dinner)' : 'Dinner', sKey: 'dinnerStart' as const, eKey: 'dinnerEnd' as const },
              ].map((row) => (
                <div
                  key={row.sKey}
                  className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between xl:flex-col xl:items-stretch gap-2"
                >
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                    {row.label}
                  </span>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 font-mono text-xs min-w-0 sm:w-[300px] xl:w-full">
                    <input
                      type="time"
                      value={draft[row.sKey]}
                      onChange={(e) => updateDraft({ [row.sKey]: e.target.value })}
                      className="w-full min-w-0 h-9 px-2 text-[11px] sm:text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                    />
                    <span className="text-slate-400 text-center">–</span>
                    <input
                      type="time"
                      value={draft[row.eKey]}
                      onChange={(e) => updateDraft({ [row.eKey]: e.target.value })}
                      className="w-full min-w-0 h-9 px-2 text-[11px] sm:text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mb-1">
              {isBn ? 'কাউন্টার নিয়মাবলী' : 'Counter Controls'}
            </h2>
            <ToggleRow
              label={isBn ? 'প্রক্সি (অন্যের হয়ে) খাবার নেওয়ার অনুমতি' : 'Allow Proxy Meal Pickup'}
              desc={isBn ? 'একজন কর্মী অনুপস্থিত সহকর্মীর খাবার নিতে পারবেন' : 'Let coworkers collect meals using a proxy ID'}
              checked={draft.allowProxyPickup}
              onChange={(v) => updateDraft({ allowProxyPickup: v })}
            />
            <ToggleRow
              label={isBn ? 'সময় অনুযায়ী স্বয়ংক্রিয় মিল নির্বাচন' : 'Auto-detect Meal by Time'}
              desc={isBn ? 'কাউন্টারে ঢুকলেই বর্তমান সময়ের খাবার সিলেক্ট থাকবে' : 'Pre-select Breakfast/Lunch/Dinner based on clock'}
              checked={draft.autoDetectMealType}
              onChange={(v) => updateDraft({ autoDetectMealType: v })}
            />
            <ToggleRow
              label={isBn ? 'শুধু QR স্ক্যান মোড (ম্যানুয়াল আইডি বন্ধ)' : 'Strict QR-Only Distribution'}
              desc={isBn ? 'ম্যানুয়াল আইডি টাইপ না করে শুধু QR দিয়ে সার্ভ করুন' : 'Require QR pass scans instead of typing IDs'}
              checked={draft.strictQrOnly}
              onChange={(v) => updateDraft({ strictQrOnly: v })}
            />
            <ToggleRow
              label={isBn ? 'বাকি থাকলে কাউন্টারে সতর্কবার্তা' : 'Show Balance Due Warning'}
              desc={isBn ? 'যাদের পেমেন্ট বাকি তাদের কার্ডে অ্যালার্ট দেখাবে' : 'Highlight unpaid or partial dues during serving'}
              checked={draft.showDueWarningAtCounter}
              onChange={(v) => updateDraft({ showDueWarningAtCounter: v })}
            />
          </div>
        </div>
      )}

      {/* 4. APPROVALS & BILLING */}
      {section === 'billing' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mb-1">
              {isBn ? 'অনুমোদন নিয়ম' : 'Approval Workflow Rules'}
            </h2>
            <ToggleRow
              label={isBn ? 'চালুর আগে পেমেন্ট বাধ্যতামূলক' : 'Require Payment Before Activation'}
              desc={isBn ? 'টাকা না নিলে সাবস্ক্রিপশন চালু করতে সতর্ক করবে' : 'Warn reviewers before activating unpaid plans'}
              checked={draft.requirePaymentOnApproval}
              onChange={(v) => updateDraft({ requirePaymentOnApproval: v })}
            />
            <ToggleRow
              label={isBn ? 'অনুমোদনে অটো QR কোড তৈরি' : 'Auto-Generate QR on Approval'}
              desc={isBn ? 'কর্মী অনুমোদনের সাথে সাথেই ইউনিক ডিজিটাল পাস তৈরি হবে' : 'Issue a unique QR meal pass automatically'}
              checked={draft.autoQrOnApproval}
              onChange={(v) => updateDraft({ autoQrOnApproval: v })}
            />
          </div>

          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'পেমেন্ট ও রসিদ ডিফল্ট' : 'Payment & Receipt Defaults'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_130px] gap-3.5 items-end">
              <label className="block min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  {isBn ? 'ডিফল্ট পেমেন্ট পদ্ধতি' : 'Default Payment Method'}
                </span>
                <select
                  value={draft.defaultPaymentMethod}
                  onChange={(e) =>
                    updateDraft({ defaultPaymentMethod: e.target.value as PaymentMethod })
                  }
                  className="w-full h-9 px-3 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="payroll_deduction">Payroll Deduction</option>
                  <option value="card">Card</option>
                </select>
              </label>
              <label className="block min-w-0">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5 whitespace-nowrap">
                  {isBn ? 'রসিদ প্রিফিক্স' : 'Receipt Prefix'}
                </span>
                <input
                  type="text"
                  value={draft.receiptPrefix}
                  onChange={(e) => updateDraft({ receiptPrefix: e.target.value.toUpperCase() })}
                  className="w-full h-9 px-3 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
                />
              </label>
            </div>
            <label className="block min-w-0">
              <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {isBn ? 'মেয়াদ শেষ হওয়ার কত দিন আগে রিমাইন্ডার দেখাবে' : 'Expiry Reminder Lead Days'}
              </span>
              <input
                type="number"
                min={1}
                max={60}
                value={draft.expiryReminderDays}
                onChange={(e) => updateDraft({ expiryReminderDays: Number(e.target.value) || 5 })}
                className="w-32 h-9 px-3 text-xs font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500"
              />
            </label>
          </div>
        </div>
      )}

      {/* 5. ALERTS & QUICK SHORTCUTS */}
      {section === 'alerts' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight mb-1">
              {isBn ? 'নোটিফিকেশন ও ব্যাজ' : 'Alert Badges'}
            </h2>
            <ToggleRow
              label={isBn ? 'কম স্টক অ্যালার্ট' : 'Low-Stock Alerts'}
              desc={isBn ? 'কিচেনের স্টক কমে গেলে সাইডবারে সংখ্যা দেখাবে' : 'Show warning badge when inventory drops low'}
              checked={draft.lowStockAlertEnabled}
              onChange={(v) => updateDraft({ lowStockAlertEnabled: v })}
            />
            <ToggleRow
              label={isBn ? 'পেন্ডিং আবেদন ব্যাজ' : 'Pending Approval Counter'}
              desc={isBn ? 'নতুন আবেদন আসলে সাইডবারে লাল সংখ্যা দেখাবে' : 'Show red count badge on Approvals menu'}
              checked={draft.pendingBadgeEnabled}
              onChange={(v) => updateDraft({ pendingBadgeEnabled: v })}
            />
          </div>

          <div className="min-w-0 overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isBn ? 'দ্রুত ম্যানেজমেন্ট শর্টকাট' : 'Quick Management Links'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                { tab: 'packages', label: isBn ? 'ফুড প্যাকেজ' : 'Food Packages' },
                { tab: 'stock', label: isBn ? 'কিচেন স্টক' : 'Kitchen Stock' },
                { tab: 'payments', label: isBn ? 'পেমেন্ট ও হিসাব' : 'Payments & Ledger' },
                { tab: 'reports', label: isBn ? 'রিপোর্ট ও এক্সপোর্ট' : 'Reports & Export' },
              ].map((link) => (
                <button
                  key={link.tab}
                  type="button"
                  onClick={() => onNavigate(link.tab)}
                  className="min-w-0 h-10 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-500 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="truncate">{link.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. STAFF & ROLES (embeds existing full RBAC screen) */}
      {section === 'staff' && (
        <StaffPermissionsPage lang={lang} isAdmin={isAdmin} isLocalMode={isLocalMode} embedded />
      )}

      {/* 6B. ADMIN LOGIN SECURITY */}
      {section === 'security' && (
        <AdminSecurityPanel
          lang={lang}
          adminToken={adminToken}
          currentAdminName={adminDisplayName}
          onSessionUpdated={onAdminSessionUpdated}
          onLockNow={onLockAdmin}
        />
      )}

      {/* 7. SYSTEM & DATA */}
      {section === 'system' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 items-stretch">
          <button
            type="button"
            onClick={onSyncCounters}
            className="min-w-0 h-full text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors flex flex-col gap-1.5"
          >
            <RefreshCw className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              {isBn ? 'ড্যাশবোর্ড সিঙ্ক করুন' : 'Sync Dashboard Counters'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {isBn ? 'মোট কর্মী ও আয়ের হিসাব পুনরায় গণনা করুন' : 'Recompute totals from live database records'}
            </p>
          </button>

          <button
            type="button"
            onClick={onSeedCatalog}
            className="min-w-0 h-full text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors flex flex-col gap-1.5"
          >
            <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              {isBn ? 'ডিফল্ট প্যাকেজ ও স্টক চালু' : 'Initialize Default Catalog'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {isBn ? 'স্ট্যান্ডার্ড প্যাকেজ ও কিচেন স্টক তালিকা যোগ করুন' : 'Seed standard meal plans & inventory items'}
            </p>
          </button>

          <button
            type="button"
            onClick={onToggleDemo}
            className="min-w-0 h-full text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500 transition-colors flex flex-col gap-1.5"
          >
            <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              {isDemoActive
                ? isBn
                  ? 'ডেমো মোড বন্ধ করুন'
                  : 'Exit Demo Preview'
                : isBn
                  ? 'ডেমো মোড চালু করুন'
                  : 'Enable Demo Preview'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {isBn ? '১৪ জন নমুনা কর্মী দিয়ে টেস্ট করুন' : 'Preview with 14 sample workers (no DB writes)'}
            </p>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="min-w-0 h-full text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors flex flex-col gap-1.5"
          >
            <Save className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              {isBn ? 'সেটিংস ব্যাকআপ (JSON)' : 'Download Settings Backup'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {isBn ? 'বর্তমান সব সেটিংস ফাইল হিসেবে সংরক্ষণ করুন' : 'Export current config to a JSON file'}
            </p>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-w-0 h-full text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500 transition-colors flex flex-col gap-1.5"
          >
            <RotateCcw className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              {isBn ? 'ডিফল্ট রিসেট করুন' : 'Reset to Defaults'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {isBn ? 'সব সেটিংস আগের ডিফল্ট অবস্থায় ফিরিয়ে নিন' : 'Restore factory settings (save to apply)'}
            </p>
          </button>
        </div>
      )}
          {notice && (
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')}>
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs sm:text-sm text-rose-800 dark:text-rose-300">
              {error}
            </div>
          )}

          {section !== 'staff' && section !== 'form' && section !== 'security' && (
            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
              {dirty && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(sanitizeAppSettings(settings));
                    setDirty(false);
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {isBn ? 'বাতিল' : 'Discard'}
                </button>
              )}
              <button
                type="button"
                disabled={saving || !dirty}
                onClick={() => void handleSave()}
                className={`inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 ${
                  dirty
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                {saving
                  ? isBn
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : dirty
                    ? isBn
                      ? 'সেটিংস সেভ করুন'
                      : 'Save Changes'
                    : isBn
                      ? 'সংরক্ষিত'
                      : 'Saved'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

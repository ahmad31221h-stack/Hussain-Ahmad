import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ScanLine,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { getSuggestedMealTypeFromSettings, todayKey } from '../lib/imageUtils';
import {
  listRecentMealLogs,
  lookupWorkerByQrOrId,
  MealVerificationResult,
  verifyAndDistributeMeal,
} from '../services/cateringService';
import {
  AppSettings,
  AttendanceRecord,
  MEAL_PLAN_META,
  MealLog,
  MealType,
  Worker,
} from '../types/catering';

interface QrScannerViewProps {
  lang: Lang;
  workers?: Worker[];
  attendance?: AttendanceRecord[];
  demoMealLogs?: MealLog[];
  isDemoActive?: boolean;
  settings?: Pick<
    AppSettings,
    | 'autoDetectMealType'
    | 'strictQrOnly'
    | 'breakfastStart'
    | 'breakfastEnd'
    | 'lunchStart'
    | 'lunchEnd'
    | 'dinnerStart'
    | 'dinnerEnd'
  >;
  onDemoServe?: (
    worker: Worker,
    mealType: MealType,
    collectedBy?: Worker,
    method?: 'qr_scan' | 'manual_id'
  ) => { ok: boolean; message: string };
  onMealServed: () => void;
}

export function QrScannerView({
  lang,
  workers = [],
  attendance = [],
  demoMealLogs,
  isDemoActive = false,
  settings,
  onDemoServe,
  onMealServed,
}: QrScannerViewProps) {
  const isBn = lang === 'bn';
  const [mealType, setMealType] = useState<MealType>(() =>
    getSuggestedMealTypeFromSettings(settings)
  );
  const [manualInput, setManualInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [busy, setBusy] = useState(false);

  const [lastWorker, setLastWorker] = useState<Worker | null>(null);
  const [result, setResult] = useState<MealVerificationResult | null>(null);
  const [todayLogs, setTodayLogs] = useState<MealLog[]>([]);
  const [error, setError] = useState('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastDecodedRef = useRef<{ code: string; ts: number }>({ code: '', ts: 0 });
  const dateKey = todayKey();

  const loadTodayLogs = async () => {
    if (isDemoActive) {
      setTodayLogs((demoMealLogs || []).filter((l) => l.dateKey === dateKey).slice(0, 50));
      return;
    }
    try {
      const logs = await listRecentMealLogs(dateKey, 50);
      setTodayLogs(logs);
    } catch {
      // silent
    }
  };

  useEffect(() => {
    void loadTodayLogs();
  }, [isDemoActive, demoMealLogs, dateKey]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const verifyDemoWorker = (
    worker: Worker,
    method: 'qr_scan' | 'manual_id'
  ): MealVerificationResult => {
    if (worker.applicationStatus !== 'approved') {
      return {
        allowed: false,
        code: 'NOT_APPROVED',
        message: `Application status is "${worker.applicationStatus.replace('_', ' ')}". Approval required.`,
        messageBn: `আবেদন এখনো "${worker.applicationStatus}" অবস্থায় আছে — অনুমোদন ছাড়া খাবার দেওয়া যাবে না।`,
      };
    }
    if (worker.subscriptionStatus !== 'active') {
      return {
        allowed: false,
        code: 'SUBSCRIPTION_INACTIVE',
        message: 'No active food subscription found.',
        messageBn: 'এই কর্মীর সক্রিয় সাবস্ক্রিপশন নেই।',
      };
    }
    if (worker.subscriptionEndDate && dateKey > worker.subscriptionEndDate) {
      return {
        allowed: false,
        code: 'SUBSCRIPTION_EXPIRED',
        message: `Subscription expired on ${worker.subscriptionEndDate}.`,
        messageBn: `সাবস্ক্রিপশনের মেয়াদ ${worker.subscriptionEndDate} তারিখে শেষ হয়েছে।`,
      };
    }
    if (worker.activeMealPlan) {
      const allowed = MEAL_PLAN_META[worker.activeMealPlan]?.meals || [];
      if (!allowed.includes(mealType)) {
        return {
          allowed: false,
          code: 'MEAL_TYPE_NOT_ALLOWED',
          message: `Selected meal (${mealType}) is not included in this worker's plan.`,
          messageBn: `এই কর্মীর প্যাকেজে ${mealType} অন্তর্ভুক্ত নেই।`,
        };
      }
    }
    const existingAtt = attendance.find(
      (a) => a.workerId === worker.id && a.dateKey === dateKey
    );
    if (existingAtt && existingAtt[mealType]) {
      return {
        allowed: false,
        code: 'DUPLICATE_MEAL',
        message: `Already received today's ${mealType}. Duplicate serving blocked.`,
        messageBn: `আজকের ${mealType} ইতিমধ্যেই নেওয়া হয়েছে। ডুপ্লিকেট ব্লক করা হয়েছে।`,
      };
    }
    if (onDemoServe) {
      const demoOutcome = onDemoServe(worker, mealType, undefined, method);
      if (!demoOutcome.ok) {
        return {
          allowed: false,
          code: 'DUPLICATE_MEAL',
          message: demoOutcome.message,
          messageBn: demoOutcome.message,
        };
      }
    }
    return {
      allowed: true,
      code: 'APPROVED_SERVE',
      message: `${worker.fullName} verified for ${mealType} (${method.replace('_', ' ')}).`,
      messageBn: `${worker.fullName}-কে ${mealType} পরিবেশনের জন্য অনুমোদন দেওয়া হয়েছে।`,
    };
  };

  const processLookup = async (rawCode: string, method: 'qr_scan' | 'manual_id') => {
    const code = rawCode.trim();
    if (!code) return;
    if (settings?.strictQrOnly && method === 'manual_id') {
      setError(
        isBn
          ? 'সেটিংসে "Strict QR Only" চালু আছে। অনুগ্রহ করে ক্যামেরা দিয়ে QR কোড স্ক্যান করুন।'
          : 'Strict QR-only mode is enabled in Settings. Please scan the worker QR code with the camera.'
      );
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    setLastWorker(null);
    try {
      if (isDemoActive) {
        const lower = code.toLowerCase();
        const worker =
          workers.find(
            (w) =>
              w.employeeId.toLowerCase() === lower ||
              (w.qrToken || '').toLowerCase() === lower
          ) || null;
        if (!worker) {
          setError(
            isBn
              ? `"${code}" এর জন্য কোনো কর্মী পাওয়া যায়নি।`
              : `No worker found matching QR token or Employee ID "${code}".`
          );
          return;
        }
        setLastWorker(worker);
        const outcome = verifyDemoWorker(worker, method);
        setResult(outcome);
        return;
      }

      const worker = await lookupWorkerByQrOrId(code);
      if (!worker) {
        setError(
          isBn
            ? `"${code}" এর জন্য কোনো কর্মী পাওয়া যায়নি।`
            : `No worker found matching QR token or Employee ID "${code}".`
        );
        return;
      }
      setLastWorker(worker);
      const outcome = await verifyAndDistributeMeal({
        worker,
        mealType,
        method,
        dateKey,
      });
      setResult(outcome);
      if (outcome.allowed) {
        await loadTodayLogs();
        onMealServed();
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setError('');
    try {
      const scanner = new Html5Qrcode('mesapro-qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const now = Date.now();
          if (
            lastDecodedRef.current.code === decodedText &&
            now - lastDecodedRef.current.ts < 3500
          ) {
            return;
          }
          lastDecodedRef.current = { code: decodedText, ts: now };
          void processLookup(decodedText, 'qr_scan');
        },
        () => {
          // frame decode miss ignored
        }
      );
      setScanning(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera access unavailable. Use manual QR token / Employee ID input below.'
      );
      setScanning(false);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      await scannerRef.current.stop().catch(() => {});
      scannerRef.current.clear();
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void processLookup(manualInput, 'manual_id');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'QR খাবার বিতরণ ও ডুপ্লিকেট প্রতিরোধ ডেস্ক' : 'QR Meal Distribution Scanner'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'কর্মীর QR কোড স্ক্যান করে তাৎক্ষণিক পরিচয়, সাবস্ক্রিপশন ও ডুপ্লিকেট মিল যাচাই করুন।'
              : 'Automatically validates identity, approval, active plan, meal eligibility, and prevents duplicate claims.'}
          </p>
        </div>

        {/* Active Meal Session Selector */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
          {(['breakfast', 'lunch', 'dinner'] as MealType[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMealType(m)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors capitalize whitespace-nowrap ${
                mealType === m
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isBn
                ? m === 'breakfast'
                  ? 'নাস্তা'
                  : m === 'lunch'
                    ? 'দুপুর'
                    : 'রাত'
                : m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Scanner Panel */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <ScanLine className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {isBn ? 'ক্যামেরা QR স্ক্যানার' : 'Live Camera QR Scanner'}
            </h2>
            {!scanning ? (
              <button
                type="button"
                onClick={() => void startCamera()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                <Camera className="w-3.5 h-3.5" />
                {isBn ? 'ক্যামেরা চালু করুন' : 'Start Camera'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                <CameraOff className="w-3.5 h-3.5" />
                {isBn ? 'ক্যামেরা বন্ধ' : 'Stop Camera'}
              </button>
            )}
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[260px] flex items-center justify-center relative">
            <div id="mesapro-qr-reader" className="w-full" />
            {!scanning && (
              <div className="text-center text-slate-400 p-6">
                <ScanLine className="w-10 h-10 mx-auto mb-2 text-slate-500 dark:text-slate-400" />
                <p className="text-xs">
                  {isBn
                    ? '"ক্যামেরা চালু করুন" চাপুন অথবা নিচে ম্যানুয়ালি QR/আইডি লিখুন'
                    : 'Click "Start Camera" to scan worker QR passes or use manual ID lookup below.'}
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-lg p-3">
              {cameraError}
            </p>
          )}

          {/* Manual Fallback Form */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              {isBn
                ? 'ম্যানুয়াল QR টোকেন বা Employee ID যাচাই'
                : 'Manual QR Token or Employee ID Lookup'}
            </label>
            {settings?.strictQrOnly && (
              <p className="mb-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-lg px-3 py-2">
                {isBn
                  ? 'সেটিংসে Strict QR Only চালু আছে — ম্যানুয়াল আইডি এন্ট্রি বন্ধ।'
                  : 'Strict QR-only mode is active in Settings — manual ID lookup is blocked.'}
              </p>
            )}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  disabled={Boolean(settings?.strictQrOnly)}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="e.g. EMP-1045 or MP-EMP1045-XXXXXX"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={busy || Boolean(settings?.strictQrOnly)}
                className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
              >
                {busy ? '...' : isBn ? 'যাচাই ও দিন' : 'Verify & Serve'}
              </button>
            </div>
          </form>
        </div>

        {/* Live Verification Result Card */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'যাচাইকরণের ফলাফল' : 'Verification Decision'}
          </h2>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
              <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!result && !error && (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? 'খাবার পরিবেশনের আগে QR স্ক্যান করুন অথবা Employee ID লিখুন।'
                : `Ready to verify ${mealType} eligibility for ${dateKey}.`}
            </div>
          )}

          {result && (
            <div
              className={`p-5 rounded-xl border ${
                result.allowed
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-950'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.allowed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-6 h-6 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="text-base font-bold">
                    {result.allowed
                      ? isBn
                        ? 'অনুমোদিত — খাবার দিন'
                        : 'VERIFIED — SERVE MEAL'
                      : result.code === 'DUPLICATE_MEAL'
                        ? isBn
                          ? 'ব্লকড — ডুপ্লিকেট খাবার'
                          : 'BLOCKED — DUPLICATE MEAL'
                        : isBn
                          ? 'অনুমোদিত নয় — ব্লকড'
                          : 'VERIFICATION FAILED'}
                  </h3>
                  <p className="text-sm mt-1">{isBn ? result.messageBn : result.message}</p>
                </div>
              </div>
            </div>
          )}

          {lastWorker && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900 dark:text-slate-100">{lastWorker.fullName}</span>
                <span className="font-mono text-xs text-slate-600 dark:text-slate-400">{lastWorker.employeeId}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lastWorker.companyName} · Villa {lastWorker.villaNumber} / Room {lastWorker.roomNumber}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Approval</span>
                  <strong className="capitalize">{lastWorker.applicationStatus.replace('_', ' ')}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Subscription</span>
                  <strong className="capitalize">{lastWorker.subscriptionStatus}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Plan</span>
                  <strong>
                    {lastWorker.activeMealPlan
                      ? MEAL_PLAN_META[lastWorker.activeMealPlan].label
                      : 'None'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block">Valid Until</span>
                  <strong className="font-mono">{lastWorker.subscriptionEndDate || '—'}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Today's Automatic Meal Distribution Feed */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isBn ? 'আজকের খাবার বিতরণের রেকর্ড' : `Today's Distribution Log (${dateKey})`}
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {todayLogs.length} {isBn ? 'টি রেকর্ড' : 'records'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 font-medium">
                <th className="py-2.5 px-4">{isBn ? 'কর্মী' : 'Worker'}</th>
                <th className="py-2.5 px-4">{isBn ? 'আইডি' : 'Employee ID'}</th>
                <th className="py-2.5 px-4">{isBn ? 'ভিলা / রুম' : 'Villa / Room'}</th>
                <th className="py-2.5 px-4">{isBn ? 'বেলা' : 'Meal'}</th>
                <th className="py-2.5 px-4">{isBn ? 'পদ্ধতি' : 'Method'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {todayLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400 text-xs">
                    {isBn ? 'আজ এখনো কোনো খাবার রেকর্ড হয়নি।' : 'No meals distributed today yet.'}
                  </td>
                </tr>
              ) : (
                todayLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">{log.workerName}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">{log.employeeId}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {log.villaNumber || '—'} / {log.roomNumber || '—'}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-teal-800 dark:text-teal-300 font-medium">{log.mealType}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">{log.method.replace('_', ' ')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

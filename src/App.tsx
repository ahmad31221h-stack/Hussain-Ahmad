import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarCheck,
  ChefHat,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  QrCode,
  Repeat,
  ScanLine,
  Search,
  ShieldCheck,
  Sun,
  UserPlus,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
  Warehouse,
  X,
} from 'lucide-react';
import { auth, db, parseFriendlyError, signInWithGoogle } from './lib/firebase';
import { exportToPdf } from './lib/exportUtils';
import { buildDemoDataset } from './lib/demoData';
import { copy, Lang } from './lib/i18n';
import { addDays, currentMonthKey, formatAed, generateQrToken, todayKey } from './lib/imageUtils';
import {
  ensureUserAccountAndRole,
  getAppSettings,
  getDashboardCounter,
  listAllSubscriptions,
  listAttendance,
  listDailyStats,
  listPackages,
  listPayments,
  listStockItems,
  listWorkers,
  lookupWorkerByQrOrId,
  readCachedAppSettings,
  recomputeDashboardCounters,
  seedDefaultCatalogIfNeeded,
} from './services/cateringService';
import {
  ensureKitchenConfigInitialized,
  subscribeKitchenConfig,
  subscribeMealRequests,
  syncSingleMealRequest,
} from './services/kitchenRequestService';
import {
  readCachedKitchenConfig,
  syncSingleWorkerPortalRequest,
  writeCachedKitchenConfig,
} from './services/workerPortalService';
import {
  flushOfflineQueue,
  mergeMealRequestsWithQueue,
  readCachedMealRequests,
  registerQueueSyncHandlers,
  startOfflineAutoSync,
  subscribeOfflineState,
} from './services/offlineSyncService';
import {
  AdminAuthSessionResponse,
  logoutAdminCredentials,
} from './services/adminAuthService';
import {
  AppSettings,
  AttendanceRecord,
  DailyStat,
  DashboardCounter,
  FoodPackage,
  KitchenConfig,
  MEAL_PLAN_META,
  MealRequest,
  MealType,
  Payment,
  StockItem,
  Subscription,
  UserRole,
  Worker,
} from './types/catering';
import { AdminAuthGate } from './components/AdminAuthGate';
import { ApprovalQueue, DemoApprovePayload } from './components/ApprovalQueue';
import { KitchenDashboard } from './components/KitchenDashboard';
import { KitchenMealRequestForm } from './components/KitchenMealRequestForm';
import { OfflineIndicator } from './components/OfflineBanner';
import { PublicWorkerPortal } from './components/PublicWorkerPortal';
import { MealCounterPage } from './components/MealCounterPage';
import { MealLogsPage } from './components/MealLogsPage';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PackagesManager } from './components/PackagesManager';
import { QrScannerView } from './components/QrScannerView';
import { ReportsAndAttendance } from './components/ReportsAndAttendance';
import { SettingsPage } from './components/SettingsPage';
import { StockManager } from './components/StockManager';
import { SubscriptionsPage } from './components/SubscriptionsPage';
import { WorkersDirectory } from './components/WorkersDirectory';
import { DemoWorkerActions, WorkerProfileModal } from './components/WorkerProfileModal';
import { WorkspaceControlBar } from './components/WorkspaceControlBar';

type NavKey =
  | 'overview'
  | 'counter'
  | 'approvals'
  | 'workers'
  | 'subscriptions'
  | 'scanner'
  | 'mealLogs'
  | 'kitchenDashboard'
  | 'packages'
  | 'payments'
  | 'stock'
  | 'attendance'
  | 'reports'
  | 'staff'
  | 'register';

export default function App() {
  const isRegisterParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('register') === '1';
  }, []);
  const isMealFormParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('meal-form') === '1' ||
      params.get('form') === '1' ||
      params.get('portal') === '1'
    );
  }, []);

  const [lang, setLang] = useState<Lang>('en');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('worker');
  const [activeTab, setActiveTab] = useState<NavKey>(isRegisterParam ? 'register' : 'overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showPublicRegister, setShowPublicRegister] = useState(isRegisterParam);
  const [showStandaloneMealForm, setShowStandaloneMealForm] = useState(isMealFormParam);
  // In-memory only admin unlock session (never stored in localStorage/sessionStorage).
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminDisplayName, setAdminDisplayName] = useState<string | null>(null);
  const [kitchenConfig, setKitchenConfig] = useState<KitchenConfig | null>(() =>
    readCachedKitchenConfig()
  );
  const [loadingKitchenConfig, setLoadingKitchenConfig] = useState(
    () => !readCachedKitchenConfig() && (typeof navigator === 'undefined' || navigator.onLine)
  );
  const [mealRequests, setMealRequests] = useState<MealRequest[]>(() =>
    mergeMealRequestsWithQueue(readCachedMealRequests())
  );
  const hadAuthHint = useMemo(() => {
    try {
      return localStorage.getItem('mesapro_had_auth') === '1';
    } catch {
      return false;
    }
  }, []);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);
  const [selectedProfileWorkerId, setSelectedProfileWorkerId] = useState<string | null>(null);
  const [externalProfileWorker, setExternalProfileWorker] = useState<Worker | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Header dropdown menus
  const [openMenu, setOpenMenu] = useState<'none' | 'notifications' | 'quick' | 'profile'>('none');
  const headerMenuRef = useRef<HTMLDivElement | null>(null);

  // Theme (Light / Dark) & Fullscreen state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('mesapro_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mesapro_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('mesapro_sidebar_collapsed', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('mesapro_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleEnterFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      setBanner({
        type: 'info',
        text: err instanceof Error ? err.message : 'Fullscreen mode is blocked by browser policy.',
      });
    }
  };

  const handleExitFullscreen = async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  // Data state
  const [packages, setPackages] = useState<FoodPackage[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [ownWorker, setOwnWorker] = useState<Worker | null>(null);
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [counters, setCounters] = useState<DashboardCounter | null>(null);
  const [attendanceDate, setAttendanceDate] = useState(todayKey());
  const [selectedForReview, setSelectedForReview] = useState<Worker | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [banner, setBanner] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
  const [demoPreviewDismissed, setDemoPreviewDismissed] = useState(false);
  const [forceDemoPreview, setForceDemoPreview] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings>(() => readCachedAppSettings());

  const isLocalAdminMode = Boolean(adminToken && !user);
  const isFirebaseStaff = Boolean(user && role !== 'worker');
  const effectiveRole: UserRole = user ? role : adminToken ? 'super_admin' : 'worker';
  const isAdmin = effectiveRole === 'super_admin' || effectiveRole === 'admin';
  const canManage = isAdmin || effectiveRole === 'manager';
  const isStaff = canManage || effectiveRole === 'distributor';
  const t = copy[lang];

  // Close header menus & global search dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setOpenMenu('none');
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const loadPublicPackages = useCallback(async () => {
    try {
      const cfg = await getAppSettings();
      setAppSettings(cfg);
      if (isRegisterParam || showPublicRegister) {
        const pkgs = await listPackages(false);
        setPackages(pkgs);
      }
    } catch {
      // silent before auth
    }
  }, [isRegisterParam, showPublicRegister]);

  useEffect(() => {
    void loadPublicPackages();
  }, [loadPublicPackages]);

  // Real-time listener for AL WAFA STER meal prices & work locations (with offline/slow safety timer)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setLoadingKitchenConfig(false);
    }, 1200);
    const unsub = subscribeKitchenConfig(
      (cfg) => {
        window.clearTimeout(timer);
        if (cfg) {
          setKitchenConfig(cfg);
          writeCachedKitchenConfig(cfg);
        } else if (typeof navigator !== 'undefined' && navigator.onLine) {
          setKitchenConfig(null);
        }
        setLoadingKitchenConfig(false);
      },
      () => {
        window.clearTimeout(timer);
        setLoadingKitchenConfig(false);
      }
    );
    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, []);

  // Offline-first auto-sync queue for meal requests & worker portal requests
  useEffect(() => {
    registerQueueSyncHandlers({
      syncMealRequest: syncSingleMealRequest,
      syncPortalRequest: syncSingleWorkerPortalRequest,
    });
    startOfflineAutoSync();
    return subscribeOfflineState(() => {
      setMealRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
    });
  }, []);

  // Keep meal requests synced live from Firestore when authenticated staff is online.
  // On a brand-new Firebase database, bootstrap settings/kitchen once for admins so
  // worker meal request submissions pass firestore.rules immediately.
  const kitchenBootstrappedRef = useRef(false);
  useEffect(() => {
    if (!user || role === 'worker') return;
    if ((role === 'admin' || role === 'super_admin') && !kitchenBootstrappedRef.current) {
      kitchenBootstrappedRef.current = true;
      void ensureKitchenConfigInitialized().then((cfg) => {
        if (cfg) setKitchenConfig(cfg);
      });
    }
    void flushOfflineQueue({ force: true });
    return subscribeMealRequests(
      (items) => setMealRequests(items),
      (err) => {
        setMealRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
        setBanner({ type: 'error', text: parseFriendlyError(err) });
      }
    );
  }, [user, role]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          localStorage.setItem('mesapro_had_auth', '1');
        } catch {
          // ignore storage errors
        }
        try {
          const info = await ensureUserAccountAndRole({
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            emailVerified: u.emailVerified,
          });
          setRole(info.role);
          const staffUser = info.role !== 'worker';
          if (!staffUser) {
            setAdminToken((prev) => {
              if (prev) void logoutAdminCredentials(prev);
              return null;
            });
            setAdminDisplayName(null);
            setActiveTab('register');
          } else if (isRegisterParam) {
            setActiveTab('register');
          }
        } catch (err) {
          setBanner({ type: 'error', text: parseFriendlyError(err) });
          setRole('worker');
        }
      } else {
        try {
          localStorage.removeItem('mesapro_had_auth');
        } catch {
          // ignore storage errors
        }
        setRole('worker');
        setWorkers([]);
        setSubscriptions([]);
        setOwnWorker(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [isRegisterParam]);

  const loadAuthenticatedData = useCallback(async () => {
    if (!authReady || !user) return;
    setLoadingData(true);
    try {
      const pkgs = await listPackages(false);
      setPackages(pkgs);

      if (isFirebaseStaff) {
        const [wList, subList, sList, dStats, attList, cData] = await Promise.all([
          listWorkers({ limitCount: 250 }),
          listAllSubscriptions(250),
          listStockItems(),
          listDailyStats(14),
          listAttendance(attendanceDate),
          getDashboardCounter(),
        ]);
        setWorkers(wList);
        setSubscriptions(subList);
        setStockItems(sList);
        setDailyStats(dStats);
        setAttendance(attList);
        setCounters(cData);
        if (canManage) {
          const pList = await listPayments(200);
          setPayments(pList);
        }
      } else {
        const mine = await listWorkers({ onlyOwn: true, limitCount: 5 });
        setOwnWorker(mine[0] || null);
      }
    } catch (err) {
      setBanner({ type: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoadingData(false);
    }
  }, [authReady, user, isFirebaseStaff, canManage, attendanceDate]);

  useEffect(() => {
    if (authReady && user) {
      void loadAuthenticatedData();
    }
  }, [authReady, user, role, attendanceDate, loadAuthenticatedData]);

  // Real-time bounded listeners for live ERP updates (workers + stock)
  useEffect(() => {
    if (!authReady || !user || !isFirebaseStaff) return;
    const unsubWorkers = onSnapshot(
      query(collection(db, 'workers'), limit(200)),
      (snap) => {
        setWorkers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Worker, 'id'>) })));
      },
      (err) => console.warn('Live workers listener:', err.message)
    );
    const unsubStock = onSnapshot(
      query(collection(db, 'stockItems'), limit(120)),
      (snap) => {
        setStockItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StockItem, 'id'>) })));
      },
      (err) => console.warn('Live stock listener:', err.message)
    );
    return () => {
      unsubWorkers();
      unsubStock();
    };
  }, [authReady, user, isFirebaseStaff]);

  const handleAdminUnlocked = (session: AdminAuthSessionResponse) => {
    setAdminToken(session.token);
    setAdminDisplayName(session.adminName);
    setShowPublicRegister(false);
    setShowStandaloneMealForm(false);
    if (!isRegisterParam) {
      setActiveTab('overview');
    }
  };

  const handleLockAdmin = () => {
    const tokenToRevoke = adminToken;
    setAdminToken(null);
    setAdminDisplayName(null);
    setOpenMenu('none');
    void logoutAdminCredentials(tokenToRevoke);
  };

  const handleConnectGoogle = async () => {
    await signInWithGoogle();
    setBanner({
      type: 'info',
      text:
        lang === 'bn'
          ? 'Google অ্যাডমিন সংযুক্ত হয়েছে—সব মোবাইল থেকে আসা আবেদন এখন লাইভ দেখা যাবে।'
          : 'Google Admin connected — live applications from all devices will now sync here.',
    });
  };

  const handleSignOut = async () => {
    const tokenToRevoke = adminToken;
    setAdminToken(null);
    setAdminDisplayName(null);
    void logoutAdminCredentials(tokenToRevoke);
    if (user) {
      await signOut(auth);
    }
    setOpenMenu('none');
    setActiveTab(isRegisterParam ? 'register' : 'overview');
  };

  const handleSyncCounters = async () => {
    if (isLocalAdminMode) {
      setBanner({
        type: 'info',
        text:
          lang === 'bn'
            ? 'লোকাল মোডে ডেমো পরিসংখ্যান প্রদর্শিত হচ্ছে—অনলাইন ডাটাবেজ সিঙ্কের প্রয়োজন নেই।'
            : 'Running in local device mode — demo metrics are ready with no cloud sync needed.',
      });
      return;
    }
    setLoadingData(true);
    setBanner(null);
    try {
      const updated = await recomputeDashboardCounters();
      setCounters(updated);
      await loadAuthenticatedData();
      setBanner({
        type: 'info',
        text: lang === 'bn' ? 'সকল পরিসংখ্যান সফলভাবে হালনাগাদ হয়েছে।' : 'Dashboard metrics synced from database.',
      });
    } catch (err) {
      setBanner({ type: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoadingData(false);
    }
  };

  const handleSeedCatalog = async () => {
    if (isLocalAdminMode) {
      setBanner({
        type: 'info',
        text:
          lang === 'bn'
            ? 'লোকাল মোডে নমুনা প্যাকেজ ও স্টক ইতিমধ্যেই লোড করা আছে।'
            : 'Sample packages and kitchen stock are already loaded in local device mode.',
      });
      return;
    }
    setLoadingData(true);
    setBanner(null);
    try {
      const res = await seedDefaultCatalogIfNeeded();
      await loadAuthenticatedData();
      setBanner({
        type: 'info',
        text:
          res.packagesSeeded > 0 || res.stockSeeded > 0
            ? `Initialized ${res.packagesSeeded} standard food packages and ${res.stockSeeded} stock items.`
            : 'Standard catalog and inventory are already initialized.',
      });
    } catch (err) {
      setBanner({ type: 'error', text: parseFriendlyError(err) });
    } finally {
      setLoadingData(false);
    }
  };

  const [demoData, setDemoData] = useState(() => buildDemoDataset());
  const isDemoActive =
    isStaff &&
    !loadingData &&
    (forceDemoPreview || (workers.length === 0 && !demoPreviewDismissed));

  const displayWorkers = isDemoActive ? demoData.workers : workers;
  const displaySubscriptions = isDemoActive ? demoData.subscriptions : subscriptions;
  const displayStockItems = isDemoActive ? demoData.stockItems : stockItems;
  const displayDailyStats = isDemoActive ? demoData.dailyStats : dailyStats;
  const displayPayments = isDemoActive ? demoData.payments : payments;
  const displayAttendance = isDemoActive ? demoData.attendance : attendance;
  const displayCounters = isDemoActive ? demoData.counters : counters;

  const handleToggleDemo = () => {
    if (isDemoActive) {
      setForceDemoPreview(false);
      setDemoPreviewDismissed(true);
    } else {
      setDemoData(buildDemoDataset());
      setForceDemoPreview(true);
      setDemoPreviewDismissed(false);
    }
  };

  const handleDemoServe = (
    worker: Worker,
    mealType: MealType,
    _collectedBy?: Worker,
    method: 'qr_scan' | 'manual_id' = 'manual_id'
  ): { ok: boolean; message: string } => {
    const today = todayKey();
    if (worker.applicationStatus !== 'approved') {
      return {
        ok: false,
        message:
          lang === 'bn'
            ? `আবেদন এখনো "${worker.applicationStatus}" অবস্থায় আছে — অনুমোদন ছাড়া খাবার দেওয়া যাবে না।`
            : `Application status is "${worker.applicationStatus.replace('_', ' ')}". Approval required.`,
      };
    }
    if (worker.subscriptionStatus !== 'active') {
      return {
        ok: false,
        message:
          lang === 'bn'
            ? 'এই কর্মীর সক্রিয় সাবস্ক্রিপশন নেই।'
            : 'No active food subscription found.',
      };
    }
    if (worker.subscriptionEndDate && today > worker.subscriptionEndDate) {
      return {
        ok: false,
        message:
          lang === 'bn'
            ? `সাবস্ক্রিপশনের মেয়াদ ${worker.subscriptionEndDate} তারিখে শেষ হয়েছে।`
            : `Subscription expired on ${worker.subscriptionEndDate}.`,
      };
    }
    if (worker.activeMealPlan) {
      const allowed = MEAL_PLAN_META[worker.activeMealPlan]?.meals || [];
      if (!allowed.includes(mealType)) {
        return {
          ok: false,
          message:
            lang === 'bn'
              ? `এই কর্মীর প্যাকেজে ${mealType} অন্তর্ভুক্ত নেই।`
              : `Selected meal (${mealType}) is not included in this worker's plan.`,
        };
      }
    }
    const existingAtt = demoData.attendance.find(
      (a) => a.workerId === worker.id && a.dateKey === today
    );
    if (existingAtt && existingAtt[mealType]) {
      return {
        ok: false,
        message:
          lang === 'bn'
            ? `আজকের ${mealType} ইতিমধ্যেই নেওয়া হয়েছে।`
            : `Already received today's ${mealType}.`,
      };
    }

    setDemoData((prev) => {
      const nextWorkers = prev.workers.map((w) =>
        w.id === worker.id ? { ...w, lastMealDate: today, lastMealType: mealType } : w
      );
      const nextSubs = prev.subscriptions.map((s) =>
        s.workerId === worker.id ? { ...s, mealsConsumed: s.mealsConsumed + 1 } : s
      );
      const attFound = prev.attendance.some(
        (a) => a.workerId === worker.id && a.dateKey === today
      );
      const nextAtt = attFound
        ? prev.attendance.map((a) =>
            a.workerId === worker.id && a.dateKey === today
              ? {
                  ...a,
                  [mealType]: true,
                  mealsTaken: a.mealsTaken + 1,
                }
              : a
          )
        : [
            {
              id: `${worker.id}_${today}`,
              workerId: worker.id,
              workerName: worker.fullName,
              employeeId: worker.employeeId,
              companyName: worker.companyName,
              department: worker.department,
              dateKey: today,
              breakfast: mealType === 'breakfast',
              lunch: mealType === 'lunch',
              dinner: mealType === 'dinner',
              mealsTaken: 1,
            },
            ...prev.attendance,
          ];
      const nextStats = prev.dailyStats.map((st) =>
        st.dateKey === today
          ? {
              ...st,
              breakfastCount: st.breakfastCount + (mealType === 'breakfast' ? 1 : 0),
              lunchCount: st.lunchCount + (mealType === 'lunch' ? 1 : 0),
              dinnerCount: st.dinnerCount + (mealType === 'dinner' ? 1 : 0),
              totalMeals: st.totalMeals + 1,
            }
          : st
      );
      const activeSubForLog = prev.subscriptions.find((s) => s.workerId === worker.id);
      const newLogEntry = {
        id: `demo_ml_${worker.id}_${today}_${mealType}_${Date.now()}`,
        workerId: worker.id,
        workerName: worker.fullName,
        employeeId: worker.employeeId,
        ownerUid: worker.ownerUid,
        companyName: worker.companyName,
        villaNumber: worker.villaNumber,
        roomNumber: worker.roomNumber,
        subscriptionId: activeSubForLog?.id || '',
        mealPlan: activeSubForLog?.mealPlan || worker.activeMealPlan || 'all_meals',
        dateKey: today,
        mealType,
        servedByUid: 'demo_staff',
        method,
        ...(_collectedBy
          ? {
              collectedByWorkerId: _collectedBy.id,
              collectedByEmployeeId: _collectedBy.employeeId,
              collectedByName: _collectedBy.fullName,
            }
          : {}),
      };
      return {
        ...prev,
        workers: nextWorkers,
        subscriptions: nextSubs,
        attendance: nextAtt,
        dailyStats: nextStats,
        mealLogs: [newLogEntry, ...prev.mealLogs],
      };
    });

    return { ok: true, message: 'Served' };
  };

  const demoWorkerActions: DemoWorkerActions = useMemo(
    () => ({
      onUpdateWorker: (workerId, updates) => {
        setDemoData((prev) => ({
          ...prev,
          workers: prev.workers.map((w) => (w.id === workerId ? { ...w, ...updates } : w)),
        }));
      },
      onSetMealStatus: (workerId, status, subId) => {
        const workerSummaryStatus: Worker['subscriptionStatus'] =
          status === 'active'
            ? 'active'
            : status === 'suspended'
              ? 'suspended'
              : status === 'expired'
                ? 'expired'
                : 'inactive';
        setDemoData((prev) => ({
          ...prev,
          workers: prev.workers.map((w) =>
            w.id === workerId ? { ...w, subscriptionStatus: workerSummaryStatus } : w
          ),
          subscriptions: prev.subscriptions.map((s) =>
            (subId ? s.id === subId : s.workerId === workerId)
              ? { ...s, status }
              : s
          ),
        }));
      },
      onApproveWorker: (workerId, activateSub) => {
        const today = todayKey();
        setDemoData((prev) => {
          const target = prev.workers.find((w) => w.id === workerId);
          if (!target) return prev;
          const sub = prev.subscriptions.find((s) => s.workerId === workerId);
          const nextSubs = prev.subscriptions.map((s) =>
            activateSub && sub && s.id === sub.id
              ? {
                  ...s,
                  status: 'active' as const,
                  startDate: today,
                  endDate: addDays(today, s.durationDays),
                }
              : s
          );
          const nextWorkers = prev.workers.map((w) =>
            w.id === workerId
              ? {
                  ...w,
                  applicationStatus: 'approved' as const,
                  qrToken: w.qrToken || generateQrToken(w.employeeId),
                  ...(activateSub && sub
                    ? {
                        activeSubscriptionId: sub.id,
                        activePackageId: sub.packageId,
                        activePackageName: sub.packageName,
                        activeMealPlan: sub.mealPlan,
                        subscriptionStartDate: today,
                        subscriptionEndDate: addDays(today, sub.durationDays),
                        subscriptionStatus: 'active' as const,
                      }
                    : {}),
                }
              : w
          );
          return { ...prev, workers: nextWorkers, subscriptions: nextSubs };
        });
      },
      onRejectWorker: (workerId, note) => {
        setDemoData((prev) => ({
          ...prev,
          workers: prev.workers.map((w) =>
            w.id === workerId
              ? {
                  ...w,
                  applicationStatus: 'rejected' as const,
                  subscriptionStatus: 'inactive' as const,
                  reviewNotes: note,
                }
              : w
          ),
        }));
      },
      onSuspendToggle: (workerId) => {
        setDemoData((prev) => {
          const target = prev.workers.find((w) => w.id === workerId);
          if (!target) return prev;
          const restoring = target.applicationStatus === 'suspended';
          const nextApp = restoring ? ('approved' as const) : ('suspended' as const);
          const nextSub = restoring ? ('active' as const) : ('suspended' as const);
          return {
            ...prev,
            workers: prev.workers.map((w) =>
              w.id === workerId
                ? { ...w, applicationStatus: nextApp, subscriptionStatus: nextSub }
                : w
            ),
            subscriptions: prev.subscriptions.map((s) =>
              s.workerId === workerId && s.id === target.activeSubscriptionId
                ? { ...s, status: nextSub }
                : s
            ),
          };
        });
      },
      onRenewSubscription: ({ worker, pkg, startDate, amountPaidAed, paymentMethod, notes }) => {
        const subId = `demo_sub_${Date.now().toString(36)}`;
        const endDate = addDays(startDate, pkg.durationDays);
        const paid = Math.max(0, Number(amountPaidAed || 0));
        const paymentStatus: Subscription['paymentStatus'] =
          paid >= pkg.priceAed ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
        const newSub: Subscription = {
          id: subId,
          workerId: worker.id,
          workerName: worker.fullName,
          employeeId: worker.employeeId,
          ownerUid: worker.ownerUid,
          packageId: pkg.id,
          packageName: pkg.name,
          durationType: pkg.durationType,
          durationDays: pkg.durationDays,
          mealPlan: pkg.mealPlan,
          mealsPerDay: pkg.mealsPerDay,
          totalMeals: pkg.totalMeals,
          mealsConsumed: 0,
          priceAed: pkg.priceAed,
          amountPaidAed: paid,
          paymentStatus,
          status: 'active',
          startDate,
          endDate,
        };
        const newPay: Payment | null =
          paid > 0
            ? {
                id: `demo_pay_${Date.now().toString(36)}`,
                workerId: worker.id,
                workerName: worker.fullName,
                employeeId: worker.employeeId,
                ownerUid: worker.ownerUid,
                subscriptionId: subId,
                packageName: pkg.name,
                amountAed: paid,
                paymentMethod,
                receiptNumber: `RCP-${todayKey().replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
                notes: notes || '',
                recordedByUid: 'demo_admin',
                paymentDate: todayKey(),
                monthKey: currentMonthKey(),
              }
            : null;
        setDemoData((prev) => ({
          ...prev,
          subscriptions: [newSub, ...prev.subscriptions],
          payments: newPay ? [newPay, ...prev.payments] : prev.payments,
          workers: prev.workers.map((w) =>
            w.id === worker.id
              ? {
                  ...w,
                  activeSubscriptionId: subId,
                  activePackageId: pkg.id,
                  activePackageName: pkg.name,
                  activeMealPlan: pkg.mealPlan,
                  subscriptionStartDate: startDate,
                  subscriptionEndDate: endDate,
                  subscriptionStatus: 'active',
                  totalPaidAed: Number(w.totalPaidAed || 0) + paid,
                }
              : w
          ),
        }));
      },
      onChangePackage: (sub, newPkg, startDate) => {
        const endDate = addDays(startDate, newPkg.durationDays);
        const paymentStatus: Subscription['paymentStatus'] =
          sub.amountPaidAed >= newPkg.priceAed
            ? 'paid'
            : sub.amountPaidAed > 0
              ? 'partial'
              : 'unpaid';
        setDemoData((prev) => ({
          ...prev,
          subscriptions: prev.subscriptions.map((s) =>
            s.id === sub.id
              ? {
                  ...s,
                  packageId: newPkg.id,
                  packageName: newPkg.name,
                  durationType: newPkg.durationType,
                  durationDays: newPkg.durationDays,
                  mealPlan: newPkg.mealPlan,
                  mealsPerDay: newPkg.mealsPerDay,
                  totalMeals: newPkg.totalMeals,
                  priceAed: newPkg.priceAed,
                  paymentStatus,
                  startDate,
                  endDate,
                }
              : s
          ),
          workers: prev.workers.map((w) =>
            w.id === sub.workerId
              ? {
                  ...w,
                  activePackageId: newPkg.id,
                  activePackageName: newPkg.name,
                  activeMealPlan: newPkg.mealPlan,
                  subscriptionStartDate: startDate,
                  subscriptionEndDate: endDate,
                }
              : w
          ),
        }));
      },
      onRecordPayment: ({ worker, sub, amountAed, paymentMethod, notes }) => {
        const amt = Number(amountAed);
        const newPay: Payment = {
          id: `demo_pay_${Date.now().toString(36)}`,
          workerId: worker.id,
          workerName: worker.fullName,
          employeeId: worker.employeeId,
          ownerUid: worker.ownerUid,
          subscriptionId: sub.id,
          packageName: sub.packageName,
          amountAed: amt,
          paymentMethod,
          receiptNumber: `RCP-${todayKey().replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
          notes: notes || '',
          recordedByUid: 'demo_admin',
          paymentDate: todayKey(),
          monthKey: currentMonthKey(),
        };
        setDemoData((prev) => ({
          ...prev,
          payments: [newPay, ...prev.payments],
          subscriptions: prev.subscriptions.map((s) => {
            if (s.id !== sub.id) return s;
            const nextPaid = Number(s.amountPaidAed || 0) + amt;
            return {
              ...s,
              amountPaidAed: nextPaid,
              paymentStatus: nextPaid >= s.priceAed ? 'paid' : 'partial',
            };
          }),
          workers: prev.workers.map((w) =>
            w.id === worker.id
              ? { ...w, totalPaidAed: Number(w.totalPaidAed || 0) + amt }
              : w
          ),
        }));
      },
    }),
    []
  );

  // Instant matches for top global search bar (prioritizes exact / suffix Employee ID)
  const globalSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const scored = displayWorkers
      .map((w) => {
        const empId = w.employeeId.toLowerCase();
        const name = w.fullName.toLowerCase();
        const phone = (w.phone || '').toLowerCase();
        const room = (w.roomNumber || '').toLowerCase();
        const villa = (w.villaNumber || '').toLowerCase();
        const project = (w.projectName || '').toLowerCase();
        let score = 0;
        if (empId === q) score = 100;
        else if (empId.endsWith(q)) score = 90;
        else if (empId.includes(q)) score = 80;
        else if (name.startsWith(q)) score = 70;
        else if (name.includes(q)) score = 60;
        else if (phone.includes(q)) score = 50;
        else if (room === q || villa.includes(q)) score = 40;
        else if (project.includes(q)) score = 30;
        return { w, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, 8).map((x) => x.w);
  }, [globalSearch, displayWorkers]);

  const selectedProfileWorker = useMemo(() => {
    if (!selectedProfileWorkerId) return null;
    return (
      displayWorkers.find((w) => w.id === selectedProfileWorkerId) ||
      (externalProfileWorker?.id === selectedProfileWorkerId ? externalProfileWorker : null)
    );
  }, [selectedProfileWorkerId, displayWorkers, externalProfileWorker]);

  const openWorkerProfile = (w: Worker) => {
    setExternalProfileWorker(w);
    setSelectedProfileWorkerId(w.id);
    setSearchDropdownOpen(false);
  };

  const handleGlobalSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;

    if (globalSearchMatches.length > 0) {
      openWorkerProfile(globalSearchMatches[0]);
      return;
    }

    if (!isDemoActive && !isLocalAdminMode) {
      setSearchBusy(true);
      try {
        const found = await lookupWorkerByQrOrId(q);
        if (found) {
          openWorkerProfile(found);
          return;
        }
      } catch {
        // fall through to show not-found dropdown
      } finally {
        setSearchBusy(false);
      }
    }

    setSearchDropdownOpen(true);
  };

  const handleDemoDecision = (payload: DemoApprovePayload) => {
    const today = todayKey();
    const {
      worker,
      sub,
      decision,
      activateSubscription,
      paymentAmountAed,
      paymentMethod,
      paymentNotes,
      reviewNotes,
    } = payload;
    const paid = decision === 'approved' ? Math.max(0, Number(paymentAmountAed || 0)) : 0;

    setDemoData((prev) => {
      const nextSubs = prev.subscriptions.map((s) => {
        if (decision === 'suspended' && s.workerId === worker.id) {
          return { ...s, status: 'suspended' as const };
        }
        if (decision === 'approved' && sub && s.id === sub.id) {
          const nextPaid = Number(s.amountPaidAed || 0) + paid;
          return {
            ...s,
            ...(paid > 0
              ? {
                  amountPaidAed: nextPaid,
                  paymentStatus:
                    nextPaid >= s.priceAed
                      ? ('paid' as const)
                      : ('partial' as const),
                }
              : {}),
            ...(activateSubscription
              ? {
                  status: 'active' as const,
                  startDate: today,
                  endDate: addDays(today, s.durationDays),
                }
              : {}),
          };
        }
        return s;
      });

      const nextWorkers = prev.workers.map((w) => {
        if (w.id !== worker.id) return w;
        const base: Worker = {
          ...w,
          applicationStatus: decision,
          reviewNotes,
        };
        if (decision === 'approved') {
          base.qrToken = w.qrToken || generateQrToken(w.employeeId);
          base.totalPaidAed = Number(w.totalPaidAed || 0) + paid;
          if (activateSubscription && sub) {
            base.activeSubscriptionId = sub.id;
            base.activePackageId = sub.packageId;
            base.activePackageName = sub.packageName;
            base.activeMealPlan = sub.mealPlan;
            base.subscriptionStartDate = today;
            base.subscriptionEndDate = addDays(today, sub.durationDays);
            base.subscriptionStatus = 'active';
          }
        } else if (decision === 'suspended') {
          base.subscriptionStatus = 'suspended';
        } else if (decision === 'rejected') {
          base.subscriptionStatus = 'inactive';
        }
        return base;
      });

      const newPay: Payment | null =
        paid > 0 && sub
          ? {
              id: `demo_pay_${Date.now().toString(36)}`,
              workerId: worker.id,
              workerName: worker.fullName,
              employeeId: worker.employeeId,
              ownerUid: worker.ownerUid,
              subscriptionId: sub.id,
              packageName: sub.packageName,
              amountAed: paid,
              paymentMethod,
              receiptNumber: `RCP-${today.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
              notes: paymentNotes || 'Payment collected upon approval',
              recordedByUid: 'demo_admin',
              paymentDate: today,
              monthKey: currentMonthKey(),
            }
          : null;

      const nextPayments = newPay ? [newPay, ...prev.payments] : prev.payments;
      const nextStats =
        paid > 0
          ? prev.dailyStats.map((st) =>
              st.dateKey === today
                ? { ...st, revenueAed: Number((st.revenueAed + paid).toFixed(2)) }
                : st
            )
          : prev.dailyStats;

      const nextCounters = {
        ...prev.counters,
        totalWorkers: nextWorkers.length,
        pendingCount: nextWorkers.filter((w) => w.applicationStatus === 'pending').length,
        approvedCount: nextWorkers.filter((w) => w.applicationStatus === 'approved').length,
        rejectedCount: nextWorkers.filter((w) => w.applicationStatus === 'rejected').length,
        correctionCount: nextWorkers.filter((w) => w.applicationStatus === 'correction_requested').length,
        suspendedCount: nextWorkers.filter((w) => w.applicationStatus === 'suspended').length,
        activeSubscriptions: nextSubs.filter((s) => s.status === 'active').length,
        totalRevenueAed: Number(
          nextPayments.reduce((sum, p) => sum + Number(p.amountAed || 0), 0).toFixed(2)
        ),
      };

      return {
        ...prev,
        workers: nextWorkers,
        subscriptions: nextSubs,
        payments: nextPayments,
        dailyStats: nextStats,
        counters: nextCounters,
      };
    });
  };

  const pendingWorkers = useMemo(
    () => displayWorkers.filter((w) => w.applicationStatus === 'pending'),
    [displayWorkers]
  );
  const pendingMealRequests = useMemo(
    () => mealRequests.filter((r) => r.status === 'pending'),
    [mealRequests]
  );
  const totalPendingApprovals = pendingWorkers.length + pendingMealRequests.length;
  const correctionWorkers = useMemo(
    () => displayWorkers.filter((w) => w.applicationStatus === 'correction_requested'),
    [displayWorkers]
  );
  const lowStockItems = useMemo(
    () => displayStockItems.filter((s) => s.quantity <= s.minThreshold),
    [displayStockItems]
  );
  const unpaidSubs = useMemo(
    () => displaySubscriptions.filter((s) => s.paymentStatus !== 'paid'),
    [displaySubscriptions]
  );
  const todayStat = useMemo(
    () => displayDailyStats.find((s) => s.dateKey === todayKey()) || null,
    [displayDailyStats]
  );
  const monthlyRevenueAed = useMemo(() => {
    const mk = currentMonthKey();
    return displayPayments
      .filter((p) => p.monthKey === mk)
      .reduce((sum, p) => sum + Number(p.amountAed || 0), 0);
  }, [displayPayments]);

  // Real live Notification Center alerts
  const notifications = useMemo(() => {
    const list: { id: string; title: string; detail: string; target: NavKey; tone: 'amber' | 'rose' | 'teal' }[] = [];
    if (pendingMealRequests.length > 0 && canManage) {
      list.push({
        id: 'pending-meals',
        title: `${pendingMealRequests.length} Pending Meal Request${pendingMealRequests.length > 1 ? 's' : ''}`,
        detail: 'Submitted via QR meal request form — ready for approval',
        target: 'approvals',
        tone: 'amber',
      });
    }
    if (pendingWorkers.length > 0 && canManage) {
      list.push({
        id: 'pending',
        title: `${pendingWorkers.length} Pending Application${pendingWorkers.length > 1 ? 's' : ''}`,
        detail: 'Waiting for Emirates ID review & approval',
        target: 'approvals',
        tone: 'amber',
      });
    }
    if (correctionWorkers.length > 0 && canManage) {
      list.push({
        id: 'correction',
        title: `${correctionWorkers.length} Correction Request${correctionWorkers.length > 1 ? 's' : ''}`,
        detail: 'Awaiting worker resubmission',
        target: 'approvals',
        tone: 'amber',
      });
    }
    if (lowStockItems.length > 0) {
      list.push({
        id: 'stock',
        title: `${lowStockItems.length} Low Stock Item${lowStockItems.length > 1 ? 's' : ''}`,
        detail: lowStockItems.map((i) => i.name).slice(0, 2).join(', '),
        target: 'stock',
        tone: 'rose',
      });
    }
    if (unpaidSubs.length > 0 && canManage) {
      const dueSum = unpaidSubs.reduce((s, x) => s + Math.max(0, x.priceAed - x.amountPaidAed), 0);
      list.push({
        id: 'dues',
        title: `${unpaidSubs.length} Subscription${unpaidSubs.length > 1 ? 's' : ''} with Due`,
        detail: `Outstanding balance: ${formatAed(dueSum)}`,
        target: 'payments',
        tone: 'teal',
      });
    }
    return list;
  }, [pendingMealRequests, pendingWorkers, correctionWorkers, lowStockItems, unpaidSubs, canManage]);

  const navItems: {
    key: NavKey;
    label: string;
    icon: typeof LayoutDashboard;
    show: boolean;
    badge?: number;
    badgeColor?: string;
    sectionHeader?: string;
  }[] = [
    {
      key: 'overview',
      label: t.nav.overview,
      icon: LayoutDashboard,
      show: isStaff,
      sectionHeader: lang === 'bn' ? 'ওয়ার্কার ও মিল অপারেশন' : 'Workers & Meals',
    },
    { key: 'counter', label: t.nav.counter, icon: Utensils, show: isStaff },
    { key: 'workers', label: t.nav.workers, icon: Users, show: isStaff },
    { key: 'approvals', label: t.nav.approvals, icon: ClipboardCheck, show: canManage, badge: appSettings.pendingBadgeEnabled ? totalPendingApprovals : 0, badgeColor: 'bg-rose-500 text-white' },
    { key: 'subscriptions', label: t.nav.subscriptions, icon: Repeat, show: isStaff },
    { key: 'scanner', label: t.nav.scanner, icon: ScanLine, show: isStaff },
    { key: 'mealLogs', label: t.nav.mealLogs, icon: UtensilsCrossed, show: isStaff },
    { key: 'register', label: t.nav.register, icon: UserPlus, show: true },
    {
      key: 'kitchenDashboard',
      label: t.nav.kitchenDashboard,
      icon: ChefHat,
      show: isStaff,
      sectionHeader: lang === 'bn' ? 'কিচেন ম্যানেজমেন্ট ও সেটিংস' : 'Kitchen & Settings',
    },
    { key: 'stock', label: t.nav.stock, icon: Warehouse, show: isStaff, badge: appSettings.lowStockAlertEnabled ? lowStockItems.length : 0, badgeColor: 'bg-amber-400 text-slate-950' },
    { key: 'packages', label: t.nav.packages, icon: Package, show: canManage },
    { key: 'payments', label: t.nav.payments, icon: Wallet, show: canManage },
    { key: 'attendance', label: t.nav.attendance, icon: CalendarCheck, show: isStaff },
    { key: 'reports', label: t.nav.reports, icon: BarChart3, show: isStaff },
    { key: 'staff', label: t.nav.staff, icon: ShieldCheck, show: isAdmin },
  ];

  const handleQuickPdf = () => {
    exportToPdf({
      filename: `mesapro-summary-${todayKey()}.pdf`,
      title: 'MesaPro Daily Executive Summary',
      headers: ['Date', 'Breakfast', 'Lunch', 'Dinner', 'Total Meals', 'Revenue AED'],
      rows: displayDailyStats.map((d) => [
        d.dateKey,
        d.breakfastCount,
        d.lunchCount,
        d.dinnerCount,
        d.totalMeals,
        d.revenueAed,
      ]),
    });
    setOpenMenu('none');
  };

  // Strictly locked QR Worker Portal: workers scanning ?meal-form=1 can ONLY see the Worker Portal (never Admin).
  if (isMealFormParam) {
    return (
      <>
        {banner && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs sm:text-sm text-rose-800 shadow-lg flex items-center justify-between gap-2">
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <PublicWorkerPortal
          config={kitchenConfig}
          loadingConfig={loadingKitchenConfig}
          isAdminView={false}
          hideHeader={true}
        />
        <OfflineIndicator />
      </>
    );
  }

  if (!authReady && hadAuthHint && !isRegisterParam) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900/70 flex items-center justify-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.common.loading}</p>
      </div>
    );
  }

  // Unauthenticated view: root URL (/) & /admin open Admin Login directly; QR links (?meal-form=1) open Worker Portal above.
  if (!user && !adminToken) {
    if (showPublicRegister) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900/70 flex flex-col">
          <main className="max-w-4xl w-full mx-auto px-3 sm:px-6 py-6">
            <KitchenMealRequestForm
              config={kitchenConfig}
              loadingConfig={loadingKitchenConfig}
              embedded
            />
          </main>
        </div>
      );
    }

    return (
      <>
        {banner && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-lg p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs sm:text-sm text-rose-800 shadow-lg flex items-center justify-between gap-2">
            <span>{banner.text}</span>
            <button type="button" onClick={() => setBanner(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <AdminAuthGate
          mode="fullscreen"
          lang={lang}
          brandName={kitchenConfig?.companyName || appSettings.brandName || 'MesaPro Admin'}
          isGoogleSignedIn={false}
          onUnlocked={handleAdminUnlocked}
          onGoogleSignIn={handleConnectGoogle}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Standalone Worker Portal preview for signed-in users/admins
  if (showStandaloneMealForm || !isStaff) {
    return (
      <>
        <PublicWorkerPortal
          config={kitchenConfig}
          loadingConfig={loadingKitchenConfig}
          isAdminView={isStaff}
          onBackToAdmin={isStaff ? () => setShowStandaloneMealForm(false) : undefined}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Require Admin Name & Password unlock before entering staff/admin dashboard
  if (!adminToken) {
    return (
      <>
        <AdminAuthGate
          mode="fullscreen"
          lang={lang}
          brandName={kitchenConfig?.companyName || appSettings.brandName || 'MesaPro Admin'}
          isGoogleSignedIn={Boolean(user)}
          googleEmail={user?.email}
          onUnlocked={handleAdminUnlocked}
          onSignOut={user ? () => void handleSignOut() : undefined}
        />
        <OfflineIndicator />
      </>
    );
  }

  const profileLabel = adminDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Admin';
  const profileSub = user?.email || (isLocalAdminMode ? (lang === 'bn' ? 'লোকাল অ্যাডমিন' : 'Local Admin') : '');
  const initials = profileLabel
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'AD';

  return (
    <div className="min-h-screen bg-[#eef3fb] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Royal-Blue ERP Sidebar (smoothly collapses to the left edge) */}
      <aside
        aria-hidden={sidebarCollapsed}
        className={`no-print hidden lg:flex shrink-0 flex-col bg-gradient-to-b from-[#06246e] via-[#072b80] to-[#04184a] dark:from-[#04143a] dark:via-[#061c52] dark:to-[#020b24] text-blue-50 sticky top-0 h-screen overflow-hidden transition-[width] duration-300 ease-in-out ${
          sidebarCollapsed ? 'w-0 shadow-none pointer-events-none' : 'w-64 shadow-xl'
        }`}
      >
        <div className="w-64 min-w-[16rem] h-full flex flex-col">
        {/* Display & Fullscreen Control Bar aligned flush with the main header row */}
        <div className="h-16 px-3 border-b border-white/10 flex items-center shrink-0">
          <WorkspaceControlBar
            theme={theme}
            isFullscreen={isFullscreen}
            hasAlerts={notifications.length > 0}
            onSetTheme={setTheme}
            onEnterFullscreen={() => void handleEnterFullscreen()}
            onExitFullscreen={() => void handleExitFullscreen()}
            onOpenAlerts={() => setOpenMenu(openMenu === 'notifications' ? 'none' : 'notifications')}
          />
        </div>

        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto sidebar-scroll">
          {navItems
            .filter((i) => i.show)
            .map((item, idx) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <div key={item.key}>
                  {item.sectionHeader && (
                    <div
                      className={`px-3 text-[10px] font-bold uppercase tracking-widest text-blue-300/75 ${
                        idx === 0 ? 'pt-1 pb-1.5' : 'mt-3 pt-3 pb-1.5 border-t border-white/15'
                      }`}
                    >
                      {item.sectionHeader}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab(item.key)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-[13.5px] font-medium rounded-xl transition-all whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#0e8eff] to-[#0a66e8] text-white shadow-md shadow-blue-950/40'
                        : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <span
                        className={`ml-auto font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                          item.badgeColor || 'bg-rose-500 text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                </div>
              );
            })}
        </nav>

        {/* Sidebar Bottom Controls */}
        <div className="p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white/10 text-white rounded-lg hover:bg-white/20"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'en' ? 'বাংলা' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium bg-white/10 text-white rounded-lg hover:bg-rose-600/80"
              aria-label="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        </div>
      </aside>

      {/* Edge Pull-Tab to Collapse / Restore Left Sidebar (stays docked at left edge when hidden) */}
      <button
        type="button"
        onClick={() => setSidebarCollapsed((prev) => !prev)}
        aria-label={
          sidebarCollapsed
            ? lang === 'bn'
              ? 'সাইডবার দেখান'
              : 'Show sidebar'
            : lang === 'bn'
              ? 'সাইডবার লুকান'
              : 'Hide sidebar'
        }
        title={
          sidebarCollapsed
            ? lang === 'bn'
              ? 'সাইডবার দেখান'
              : 'Show sidebar'
            : lang === 'bn'
              ? 'সাইডবার লুকান'
              : 'Hide sidebar'
        }
        aria-expanded={!sidebarCollapsed}
        className={`no-print hidden lg:flex fixed top-1/2 -translate-y-1/2 z-40 items-center justify-center w-3 h-9 hover:w-3.5 rounded-r-md border border-l-0 border-sky-300/40 bg-[#0d6eff]/85 hover:bg-[#0e8eff] text-white/95 shadow-sm transition-all duration-300 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 after:content-[''] after:absolute after:-inset-y-2.5 after:-inset-x-2 ${
          sidebarCollapsed ? 'left-0 opacity-80 hover:opacity-100' : 'left-64'
        }`}
      >
        {sidebarCollapsed ? (
          <ChevronRight className="w-2.5 h-2.5 stroke-[2.75]" />
        ) : (
          <ChevronLeft className="w-2.5 h-2.5 stroke-[2.75]" />
        )}
      </button>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-gradient-to-b from-[#06246e] via-[#072b80] to-[#04184a] text-white flex flex-col h-full shadow-2xl">
            <div className="px-4 pt-3 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1 text-blue-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-3 pb-3 border-b border-white/10">
              <WorkspaceControlBar
                theme={theme}
                isFullscreen={isFullscreen}
                hasAlerts={notifications.length > 0}
                onSetTheme={setTheme}
                onEnterFullscreen={() => void handleEnterFullscreen()}
                onExitFullscreen={() => void handleExitFullscreen()}
                onOpenAlerts={() => {
                  setMobileMenuOpen(false);
                  setOpenMenu('notifications');
                }}
              />
            </div>
            <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto sidebar-scroll">
              {navItems
                .filter((i) => i.show)
                .map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.key}>
                      {item.sectionHeader && (
                        <div
                          className={`px-3 text-[10px] font-bold uppercase tracking-widest text-blue-300/75 ${
                            idx === 0 ? 'pt-1 pb-1.5' : 'mt-3 pt-3 pb-1.5 border-t border-white/15'
                          }`}
                        >
                          {item.sectionHeader}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl ${
                          activeTab === item.key
                            ? 'bg-gradient-to-r from-[#0e8eff] to-[#0a66e8] text-white'
                            : 'text-blue-100 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    </div>
                  );
                })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full py-2 text-xs font-medium bg-white/15 text-white rounded-lg"
              >
                {t.common.signOut}
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top ERP Header: Global Search Bar + Notification Bell + Admin Profile + Theme Toggle */}
        <header className="no-print bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            {isStaff ? (
              <div ref={searchBoxRef} className="relative flex-1 min-w-0">
                <form
                  onSubmit={(e) => void handleGlobalSearchSubmit(e)}
                  className="relative flex-1 min-w-0"
                >
                  <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={globalSearch}
                    onFocus={() => {
                      if (globalSearch.trim()) setSearchDropdownOpen(true);
                    }}
                    onChange={(e) => {
                      setGlobalSearch(e.target.value);
                      setSearchDropdownOpen(Boolean(e.target.value.trim()));
                    }}
                    placeholder={
                      lang === 'bn'
                        ? 'আইডি বা নাম লিখে সরাসরি প্রোফাইল খুলুন...'
                        : 'Type worker ID or name to open profile...'
                    }
                    className="w-full pl-10 pr-9 py-2 text-sm rounded-full bg-[#e6eefc] dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none transition-colors"
                  />
                  {globalSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearch('');
                        setSearchDropdownOpen(false);
                      }}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </form>

                {searchDropdownOpen && globalSearch.trim().length > 0 && (
                  <div className="absolute left-0 right-0 mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-50">
                    {searchBusy ? (
                      <div className="px-4 py-4 text-xs text-slate-500 dark:text-slate-400 text-center">
                        {lang === 'bn' ? 'আইডি খোঁজা হচ্ছে...' : 'Searching database...'}
                      </div>
                    ) : globalSearchMatches.length === 0 ? (
                      <div className="px-4 py-5 text-center space-y-1">
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          {lang === 'bn'
                            ? `"${globalSearch.trim()}" আইডির কোনো কর্মী পাওয়া যায়নি`
                            : `No worker found for "${globalSearch.trim()}"`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {lang === 'bn'
                            ? 'সঠিক এমপ্লয়ি আইডি (যেমন: EMP-10427) লিখে Enter চাপুন।'
                            : 'Try an employee ID like EMP-10427, name, phone, or room.'}
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center justify-between">
                          <span>
                            {lang === 'bn' ? 'সরাসরি প্রোফাইল খুলতে ক্লিক করুন' : 'Click to open full worker profile'}
                          </span>
                          <span className="font-mono">{globalSearchMatches.length}</span>
                        </div>
                        {globalSearchMatches.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => openWorkerProfile(w)}
                            className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-3 transition-colors"
                          >
                            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {w.fullName
                                .split(' ')
                                .filter(Boolean)
                                .map((p) => p[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {w.fullName}
                                </span>
                                {w.projectName && (
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 shrink-0">
                                    {w.projectName}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                {w.employeeId} · {w.villaNumber} / {w.roomNumber}
                              </p>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                                w.subscriptionStatus === 'active'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : w.subscriptionStatus === 'suspended'
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {w.subscriptionStatus === 'active'
                                ? lang === 'bn'
                                  ? 'চালু'
                                  : 'Active'
                                : w.subscriptionStatus === 'suspended'
                                  ? lang === 'bn'
                                    ? 'বন্ধ'
                                    : 'Paused'
                                  : w.applicationStatus}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {t.brand} / {t.nav[activeTab]}
              </span>
            )}
          </div>

          <div ref={headerMenuRef} className="flex items-center gap-2 sm:gap-3 shrink-0 relative">
            {/* Quick Theme Circle Button (matching top-right of mockup) */}
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle dark mode"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="w-9 h-9 rounded-full bg-[#09235c] dark:bg-amber-400 text-white dark:text-slate-950 flex items-center justify-center hover:brightness-110 transition-all shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {/* Quick Actions */}
            {isStaff && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'quick' ? 'none' : 'quick')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{lang === 'bn' ? 'কুইক অ্যাকশন' : 'Quick Actions'}</span>
                  <ChevronDown className="w-3 h-3" />
                </button>
                {openMenu === 'quick' && (
                  <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg py-1.5 z-40">
                    {[
                      { label: 'Register New Worker', tab: 'register' as NavKey },
                      { label: 'Open QR Meal Scanner', tab: 'scanner' as NavKey },
                      { label: 'Review Pending Approvals', tab: 'approvals' as NavKey, hide: !canManage },
                      { label: 'Manage Subscriptions', tab: 'subscriptions' as NavKey },
                      { label: 'Staff & Admin Roles', tab: 'staff' as NavKey, hide: !isAdmin },
                    ]
                      .filter((x) => !x.hide)
                      .map((act) => (
                        <button
                          key={act.label}
                          type="button"
                          onClick={() => {
                            setActiveTab(act.tab);
                            setOpenMenu('none');
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium"
                        >
                          {act.label}
                        </button>
                      ))}
                    <div className="border-t border-slate-100 dark:border-slate-800/80 my-1" />
                    <button
                      type="button"
                      onClick={handleQuickPdf}
                      className="w-full text-left px-4 py-2 text-xs text-teal-700 dark:text-teal-400 hover:bg-teal-50 font-medium"
                    >
                      Export Daily Summary PDF
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Notification Center */}
            {isStaff && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'notifications' ? 'none' : 'notifications')}
                  className="relative p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                  aria-label="Notification Center"
                >
                  <Bell className="w-4 h-4" />
                  {notifications.length > 0 && (
                    <span className="absolute top-1 right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                      {notifications.length}
                    </span>
                  )}
                </button>
                {openMenu === 'notifications' && (
                  <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-40">
                    <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {lang === 'bn' ? 'নোটিফিকেশন সেন্টার' : 'Notification Center'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {notifications.length} active
                      </span>
                    </div>
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                        All caught up. No operational alerts right now.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(n.target);
                              setOpenMenu('none');
                            }}
                            className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-start gap-2.5"
                          >
                            <AlertTriangle
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                n.tone === 'rose'
                                  ? 'text-rose-600'
                                  : n.tone === 'amber'
                                    ? 'text-amber-600'
                                    : 'text-teal-700 dark:text-teal-400'
                              }`}
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{n.detail}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Admin Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'profile' ? 'none' : 'profile')}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span className="w-8 h-8 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[120px]">
                    {profileLabel}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 capitalize">
                    {effectiveRole.replace('_', ' ')}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden md:block" />
              </button>
              {openMenu === 'profile' && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg py-2 z-40">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/80">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {profileLabel}
                    </p>
                    {profileSub && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                        {profileSub}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLang(lang === 'en' ? 'bn' : 'en');
                      setOpenMenu('none');
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-2"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Switch to {lang === 'en' ? 'বাংলা' : 'English'}
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('staff');
                        setOpenMenu('none');
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-2"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {lang === 'bn' ? 'সেটিংস ও নিরাপত্তা' : 'Settings & Security'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleLockAdmin}
                    className="w-full text-left px-4 py-2 text-xs text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-2"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'অ্যাডমিন প্যানেল লক করুন' : 'Lock Admin Screen'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full text-left px-4 py-2 text-xs text-rose-700 dark:text-rose-400 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800/80 mt-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t.common.signOut}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {banner && (
            <div
              className={`mb-6 p-3.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
                banner.type === 'error'
                  ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300'
                  : 'bg-teal-50 dark:bg-teal-950/50 border-teal-200 dark:border-teal-800/70 text-teal-900 dark:text-teal-300'
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                onClick={() => setBanner(null)}
                className="text-current opacity-70 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {isDemoActive && activeTab !== 'staff' && (
            <div className="mb-5 px-4 py-2.5 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                {lang === 'bn'
                  ? 'টেম্পোরারি ডেমো প্রিভিউ (১৪ জন) — এই তথ্যগুলো শুধু দেখার জন্য, আপনার ডাটাবেজে সেভ করা হয়নি।'
                  : 'Temporary Demo Preview (14 Workers) — Sample data for visual preview only; not saved to your database.'}
              </span>
              <button
                type="button"
                onClick={handleToggleDemo}
                className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition-colors whitespace-nowrap"
              >
                {lang === 'bn' ? 'আসল ডেটা দেখুন' : 'Exit Demo'}
              </button>
            </div>
          )}

          {activeTab === 'overview' && isStaff && (
            <OverviewDashboard
              lang={lang}
              adminName={profileLabel.split(' ')[0]}
              counters={displayCounters}
              workers={displayWorkers}
              subscriptions={displaySubscriptions}
              todayStat={todayStat}
              recentStats={displayDailyStats}
              monthlyRevenueAed={monthlyRevenueAed}
              todayAttendanceCount={displayAttendance.length}
              pendingWorkers={pendingWorkers}
              loading={loadingData}
              canManage={canManage}
              isDemoActive={isDemoActive}
              onToggleDemo={handleToggleDemo}
              onSyncCounters={() => void handleSyncCounters()}
              onNavigate={(tab) => setActiveTab(tab as NavKey)}
              onSelectWorker={(w) => {
                setSelectedForReview(w);
                setActiveTab('approvals');
              }}
            />
          )}

          {activeTab === 'counter' && isStaff && (
            <MealCounterPage
              lang={lang}
              workers={displayWorkers}
              subscriptions={displaySubscriptions}
              attendance={displayAttendance}
              demoMealLogs={isDemoActive ? demoData.mealLogs : undefined}
              settings={appSettings}
              canManage={canManage}
              isDemoActive={isDemoActive}
              onDemoServe={handleDemoServe}
              onMealServed={() => void loadAuthenticatedData()}
            />
          )}

          {activeTab === 'approvals' && canManage && (
            <ApprovalQueue
              lang={lang}
              workers={displayWorkers}
              subscriptions={displaySubscriptions}
              mealRequests={mealRequests}
              isLocalMode={isLocalAdminMode}
              initialSelected={selectedForReview}
              isDemoActive={isDemoActive}
              defaultPaymentMethod={appSettings.defaultPaymentMethod}
              onConnectGoogle={handleConnectGoogle}
              onDemoDecision={isDemoActive ? handleDemoDecision : undefined}
              onMealRequestUpdated={() => {
                setMealRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
              }}
              onUpdated={() => {
                setSelectedForReview(null);
                if (!isDemoActive) {
                  void loadAuthenticatedData();
                }
              }}
            />
          )}

          {activeTab === 'workers' && isStaff && (
            <WorkersDirectory
              lang={lang}
              workers={displayWorkers}
              subscriptions={displaySubscriptions}
              attendance={displayAttendance}
              payments={displayPayments}
              demoMealLogs={isDemoActive ? demoData.mealLogs : undefined}
              packages={packages}
              canManage={canManage && !isDemoActive}
              isDemoActive={isDemoActive}
              onUpdated={() => void loadAuthenticatedData()}
            />
          )}

          {activeTab === 'subscriptions' && isStaff && (
            <SubscriptionsPage
              lang={lang}
              subscriptions={displaySubscriptions}
              packages={packages}
              canManage={canManage && !isDemoActive}
              onUpdated={() => void loadAuthenticatedData()}
            />
          )}

          {activeTab === 'scanner' && isStaff && (
            <QrScannerView
              lang={lang}
              workers={displayWorkers}
              attendance={displayAttendance}
              demoMealLogs={isDemoActive ? demoData.mealLogs : undefined}
              isDemoActive={isDemoActive}
              settings={appSettings}
              onDemoServe={handleDemoServe}
              onMealServed={() => void loadAuthenticatedData()}
            />
          )}

          {activeTab === 'mealLogs' && isStaff && (
            <MealLogsPage
              lang={lang}
              isDemoActive={isDemoActive}
              demoMealLogs={isDemoActive ? demoData.mealLogs : undefined}
            />
          )}

          {activeTab === 'kitchenDashboard' && isStaff && (
            <KitchenDashboard
              lang={lang}
              workers={displayWorkers}
              subscriptions={displaySubscriptions}
              stockItems={displayStockItems}
              todayStat={todayStat}
              canManage={canManage}
              isDemoActive={isDemoActive}
              onSeedCatalog={() => void handleSeedCatalog()}
              onNavigate={(tab) => setActiveTab(tab as NavKey)}
            />
          )}

          {activeTab === 'packages' && canManage && (
            <PackagesManager
              lang={lang}
              packages={packages}
              isAdmin={isAdmin && !isDemoActive}
              onUpdated={() => void loadAuthenticatedData()}
            />
          )}

          {activeTab === 'stock' && isStaff && (
            <StockManager
              lang={lang}
              items={displayStockItems}
              isAdmin={isAdmin && !isDemoActive}
              canManage={canManage && !isDemoActive}
              onUpdated={() => void loadAuthenticatedData()}
            />
          )}

          {(activeTab === 'payments' || activeTab === 'attendance' || activeTab === 'reports') &&
            isStaff && (
              <ReportsAndAttendance
                mode={activeTab}
                lang={lang}
                payments={displayPayments}
                subscriptions={displaySubscriptions}
                workers={displayWorkers}
                attendance={displayAttendance}
                dailyStats={displayDailyStats}
                selectedDate={attendanceDate}
                canManage={canManage && !isDemoActive}
                defaultPaymentMethod={appSettings.defaultPaymentMethod}
                onDateChange={(d) => setAttendanceDate(d)}
                onUpdated={() => void loadAuthenticatedData()}
              />
            )}

          {activeTab === 'staff' && isAdmin && (
            <SettingsPage
              lang={lang}
              theme={theme}
              settings={appSettings}
              kitchenConfig={kitchenConfig}
              isAdmin={isAdmin}
              canManage={canManage}
              isDemoActive={isDemoActive}
              isLocalMode={isLocalAdminMode}
              adminToken={adminToken}
              adminDisplayName={adminDisplayName}
              onAdminSessionUpdated={handleAdminUnlocked}
              onLockAdmin={handleLockAdmin}
              onSettingsChange={setAppSettings}
              onKitchenConfigSaved={(next) => {
                setKitchenConfig(next);
                writeCachedKitchenConfig(next);
              }}
              onOpenMealRequestForm={() => setShowStandaloneMealForm(true)}
              onSetTheme={setTheme}
              onSetLang={setLang}
              onToggleDemo={handleToggleDemo}
              onSyncCounters={() => void handleSyncCounters()}
              onSeedCatalog={() => void handleSeedCatalog()}
              onNavigate={(tab) => setActiveTab(tab as NavKey)}
            />
          )}

          {activeTab === 'register' && (
            <KitchenMealRequestForm
              config={kitchenConfig}
              loadingConfig={loadingKitchenConfig}
              embedded
              onSubmitted={() => {
                setMealRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
              }}
            />
          )}
        </main>
      </div>

      {/* Dedicated Single-Worker Profile Modal (opened directly from top search bar) */}
      {selectedProfileWorker && (
        <WorkerProfileModal
          lang={lang}
          worker={selectedProfileWorker}
          packages={packages}
          allSubscriptions={displaySubscriptions}
          allPayments={displayPayments}
          todayAttendance={displayAttendance}
          demoMealLogs={isDemoActive ? demoData.mealLogs : undefined}
          canManage={canManage}
          isDemoActive={isDemoActive}
          demoActions={isDemoActive ? demoWorkerActions : undefined}
          onClose={() => {
            setSelectedProfileWorkerId(null);
            setExternalProfileWorker(null);
          }}
          onUpdated={() => void loadAuthenticatedData()}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}

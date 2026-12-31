import { addDays, currentMonthKey, shiftDays, todayKey } from './imageUtils';
import {
  AttendanceRecord,
  DashboardCounter,
  DailyStat,
  MealLog,
  Payment,
  StockItem,
  Subscription,
  Worker,
} from '../types/catering';

export interface DemoDataset {
  workers: Worker[];
  subscriptions: Subscription[];
  dailyStats: DailyStat[];
  payments: Payment[];
  attendance: AttendanceRecord[];
  mealLogs: MealLog[];
  stockItems: StockItem[];
  counters: DashboardCounter;
}

export function buildDemoDataset(): DemoDataset {
  const today = todayKey();
  const mk = currentMonthKey();

  const rawWorkers: Array<{
    id: string;
    fullName: string;
    employeeId: string;
    phone: string;
    villa: string;
    room: string;
    company: string;
    project: string;
    dept: string;
    desig: string;
    nat: string;
    eid4: string;
    appStatus: Worker['applicationStatus'];
    subStatus: Worker['subscriptionStatus'];
    pkgName: string;
    durType: Subscription['durationType'];
    days: number;
    mealPlan: Subscription['mealPlan'];
    mealsPerDay: number;
    priceAed: number;
    paidAed: number;
    startOffset: number;
    tookToday?: Worker['lastMealType'];
    mealsTakenToday?: { b: boolean; l: boolean; d: boolean };
  }> = [
    {
      id: 'demo_w_01',
      fullName: 'Md. Rahim Ahmed',
      employeeId: 'EMP-10428',
      phone: '+971 50 482 1101',
      villa: 'Villa 12',
      room: '204',
      company: 'Al Futtaim Facilities',
      project: 'DTC',
      dept: 'Electrical',
      desig: 'Senior Technician',
      nat: 'Bangladesh',
      eid4: '4821',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -29,
      tookToday: 'lunch',
      mealsTakenToday: { b: true, l: true, d: false },
    },
    {
      id: 'demo_w_02',
      fullName: 'Sultan Mia',
      employeeId: 'EMP-10427',
      phone: '+971 50 482 1102',
      villa: 'Villa 12',
      room: '206',
      company: 'Al Futtaim Facilities',
      project: 'DTC',
      dept: 'HVAC',
      desig: 'HVAC Operator',
      nat: 'Bangladesh',
      eid4: '7192',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -18,
      tookToday: 'lunch',
      mealsTakenToday: { b: true, l: true, d: false },
    },
    {
      id: 'demo_w_03',
      fullName: 'Rasel Khan',
      employeeId: 'EMP-10426',
      phone: '+971 52 331 2203',
      villa: 'Villa 08',
      room: '101',
      company: 'Emirates MEP',
      project: 'Medical',
      dept: 'Plumbing',
      desig: 'Lead Plumber',
      nat: 'Bangladesh',
      eid4: '9304',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -26,
      tookToday: 'dinner',
      mealsTakenToday: { b: true, l: true, d: true },
    },
    {
      id: 'demo_w_04',
      fullName: 'Karim Uddin',
      employeeId: 'EMP-10425',
      phone: '+971 55 918 3304',
      villa: 'Villa 08',
      room: '108',
      company: 'Gulf Contracting',
      project: 'Metro',
      dept: 'Civil',
      desig: 'Helper',
      nat: 'Bangladesh',
      eid4: '2218',
      appStatus: 'rejected',
      subStatus: 'inactive',
      pkgName: '15 Days Lunch + Dinner',
      durType: '15_days',
      days: 15,
      mealPlan: 'lunch_dinner',
      mealsPerDay: 2,
      priceAed: 190,
      paidAed: 0,
      startOffset: -2,
    },
    {
      id: 'demo_w_05',
      fullName: 'Tariqul Islam',
      employeeId: 'EMP-10424',
      phone: '+971 56 774 4405',
      villa: 'Villa 04',
      room: '302',
      company: 'Al Futtaim Facilities',
      project: 'Medical',
      dept: 'Mechanical',
      desig: 'Technician',
      nat: 'Bangladesh',
      eid4: '6530',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month Lunch + Dinner',
      durType: '1_month',
      days: 30,
      mealPlan: 'lunch_dinner',
      mealsPerDay: 2,
      priceAed: 340,
      paidAed: 340,
      startOffset: -12,
      tookToday: 'lunch',
      mealsTakenToday: { b: true, l: true, d: false },
    },
    {
      id: 'demo_w_06',
      fullName: 'Kamrul Hasan',
      employeeId: 'EMP-10423',
      phone: '+971 50 615 5506',
      villa: 'Villa 04',
      room: '305',
      company: 'Emirates MEP',
      project: 'DTC',
      dept: 'Electrical',
      desig: 'Electrician',
      nat: 'Bangladesh',
      eid4: '8411',
      appStatus: 'pending',
      subStatus: 'inactive',
      pkgName: '15 Days All Meals',
      durType: '15_days',
      days: 15,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 230,
      paidAed: 0,
      startOffset: 0,
    },
    {
      id: 'demo_w_07',
      fullName: 'Arif Hossain',
      employeeId: 'EMP-10422',
      phone: '+971 54 209 6607',
      villa: 'Villa 15',
      room: '112',
      company: 'Gulf Contracting',
      project: 'Airport',
      dept: 'Carpentry',
      desig: 'Carpenter',
      nat: 'Bangladesh',
      eid4: '1198',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -10,
      tookToday: 'lunch',
      mealsTakenToday: { b: true, l: true, d: false },
    },
    {
      id: 'demo_w_08',
      fullName: 'Nasir Uddin',
      employeeId: 'EMP-10421',
      phone: '+971 52 882 7708',
      villa: 'Villa 15',
      room: '114',
      company: 'Al Futtaim Facilities',
      project: 'DTC',
      dept: 'Logistics',
      desig: 'Driver',
      nat: 'Bangladesh',
      eid4: '5502',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '15 Days All Meals',
      durType: '15_days',
      days: 15,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 230,
      paidAed: 150,
      startOffset: -11,
    },
    {
      id: 'demo_w_09',
      fullName: 'Shakil Mahmud',
      employeeId: 'EMP-10420',
      phone: '+971 58 103 8809',
      villa: 'Villa 02',
      room: '201',
      company: 'Emirates MEP',
      project: 'Medical',
      dept: 'Maintenance',
      desig: 'Supervisor',
      nat: 'Bangladesh',
      eid4: '3907',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -8,
      tookToday: 'lunch',
      mealsTakenToday: { b: true, l: true, d: false },
    },
    {
      id: 'demo_w_10',
      fullName: 'Farhan Siddiqui',
      employeeId: 'EMP-10419',
      phone: '+971 50 321 9910',
      villa: 'Villa 02',
      room: '209',
      company: 'Al Futtaim Facilities',
      project: 'Airport',
      dept: 'Safety',
      desig: 'HSE Officer',
      nat: 'Pakistan',
      eid4: '7743',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '30 Days All Meals',
      durType: '30_days',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 420,
      startOffset: -14,
      tookToday: 'dinner',
      mealsTakenToday: { b: true, l: true, d: true },
    },
    {
      id: 'demo_w_11',
      fullName: 'Bilal Hussain',
      employeeId: 'EMP-10418',
      phone: '+971 55 449 1011',
      villa: 'Villa 09',
      room: '105',
      company: 'Gulf Contracting',
      project: 'Metro',
      dept: 'Masonry',
      desig: 'Mason',
      nat: 'Pakistan',
      eid4: '6019',
      appStatus: 'pending',
      subStatus: 'inactive',
      pkgName: '15 Days Lunch + Dinner',
      durType: '15_days',
      days: 15,
      mealPlan: 'lunch_dinner',
      mealsPerDay: 2,
      priceAed: 190,
      paidAed: 0,
      startOffset: 0,
    },
    {
      id: 'demo_w_12',
      fullName: 'Imran Sheikh',
      employeeId: 'EMP-10417',
      phone: '+971 56 802 1212',
      villa: 'Villa 09',
      room: '107',
      company: 'Emirates MEP',
      project: 'Medical',
      dept: 'Welding',
      desig: 'Welder',
      nat: 'India',
      eid4: '2840',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: '1 Month Breakfast + Lunch',
      durType: '1_month',
      days: 30,
      mealPlan: 'breakfast_lunch',
      mealsPerDay: 2,
      priceAed: 340,
      paidAed: 340,
      startOffset: -9,
    },
    {
      id: 'demo_w_13',
      fullName: 'Rajesh Kumar',
      employeeId: 'EMP-10416',
      phone: '+971 50 998 1313',
      villa: 'Villa 12',
      room: '210',
      company: 'Al Futtaim Facilities',
      project: 'DTC',
      dept: 'Electrical',
      desig: 'Technician',
      nat: 'India',
      eid4: '4491',
      appStatus: 'approved',
      subStatus: 'active',
      pkgName: 'Custom 20 Days',
      durType: 'custom',
      days: 20,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 290,
      paidAed: 290,
      startOffset: -5,
      tookToday: 'breakfast',
      mealsTakenToday: { b: true, l: false, d: false },
    },
    {
      id: 'demo_w_14',
      fullName: 'Habib Rahman',
      employeeId: 'EMP-10415',
      phone: '+971 54 317 1414',
      villa: 'Villa 08',
      room: '104',
      company: 'Gulf Contracting',
      project: 'Airport',
      dept: 'Painting',
      desig: 'Painter',
      nat: 'Bangladesh',
      eid4: '8865',
      appStatus: 'pending',
      subStatus: 'inactive',
      pkgName: '1 Month All Meals',
      durType: '1_month',
      days: 30,
      mealPlan: 'all_meals',
      mealsPerDay: 3,
      priceAed: 420,
      paidAed: 0,
      startOffset: 0,
    },
  ];

  const workers: Worker[] = rawWorkers.map((r) => {
    const startDate = shiftDays(today, r.startOffset);
    const endDate = addDays(startDate, r.days);
    return {
      id: r.id,
      ownerUid: 'demo_preview',
      fullName: r.fullName,
      employeeId: r.employeeId,
      phone: r.phone,
      roomNumber: r.room,
      villaNumber: r.villa,
      companyName: r.company,
      projectName: r.project,
      department: r.dept,
      designation: r.desig,
      nationality: r.nat,
      joiningDate: startDate,
      emiratesIdLast4: r.eid4,
      applicationStatus: r.appStatus,
      hasProfilePhoto: false,
      hasEidFront: false,
      hasEidBack: false,
      qrToken: `DEMO-${r.employeeId}`,
      activeSubscriptionId: `demo_sub_${r.id.slice(-2)}`,
      activePackageId: `demo_pkg_${r.durType}`,
      activePackageName: r.pkgName,
      activeMealPlan: r.mealPlan,
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate,
      subscriptionStatus: r.subStatus,
      totalPaidAed: r.paidAed,
      ...(r.tookToday ? { lastMealDate: today, lastMealType: r.tookToday } : {}),
    };
  });

  const subscriptions: Subscription[] = rawWorkers.map((r) => {
    const startDate = shiftDays(today, r.startOffset);
    const endDate = addDays(startDate, r.days);
    const paymentStatus: Subscription['paymentStatus'] =
      r.paidAed >= r.priceAed ? 'paid' : r.paidAed > 0 ? 'partial' : 'unpaid';
    const subStatus: Subscription['status'] =
      r.appStatus === 'approved' ? 'active' : r.appStatus === 'rejected' ? 'cancelled' : 'pending';
    const takenCount = r.mealsTakenToday
      ? (r.mealsTakenToday.b ? 1 : 0) + (r.mealsTakenToday.l ? 1 : 0) + (r.mealsTakenToday.d ? 1 : 0)
      : 0;
    return {
      id: `demo_sub_${r.id.slice(-2)}`,
      workerId: r.id,
      workerName: r.fullName,
      employeeId: r.employeeId,
      ownerUid: 'demo_preview',
      packageId: `demo_pkg_${r.durType}`,
      packageName: r.pkgName,
      durationType: r.durType,
      durationDays: r.days,
      mealPlan: r.mealPlan,
      mealsPerDay: r.mealsPerDay,
      totalMeals: r.days * r.mealsPerDay,
      mealsConsumed: r.appStatus === 'approved' ? Math.max(takenCount, Math.abs(r.startOffset) * r.mealsPerDay) : 0,
      priceAed: r.priceAed,
      amountPaidAed: r.paidAed,
      paymentStatus,
      status: subStatus,
      startDate,
      endDate,
    };
  });

  const currentPayments: Payment[] = rawWorkers
    .filter((r) => r.paidAed > 0)
    .map((r, idx) => ({
      id: `demo_pay_${idx + 1}`,
      workerId: r.id,
      workerName: r.fullName,
      employeeId: r.employeeId,
      ownerUid: 'demo_preview',
      subscriptionId: `demo_sub_${r.id.slice(-2)}`,
      packageName: r.pkgName,
      amountAed: r.paidAed,
      paymentMethod: (idx % 3 === 0 ? 'cash' : idx % 3 === 1 ? 'payroll_deduction' : 'bank_transfer') as Payment['paymentMethod'],
      receiptNumber: `RCP-DEMO-${1001 + idx}`,
      recordedByUid: 'demo_preview',
      paymentDate: shiftDays(today, Math.max(-6, r.startOffset)),
      monthKey: mk,
    }));

  // Also add completed previous-month receipts for approved workers so multi-month files look authentic
  const prevMonthDate = shiftDays(today, -32);
  const prevMk = prevMonthDate.slice(0, 7);
  const prevMonthPayments: Payment[] = rawWorkers
    .filter((r) => r.appStatus === 'approved' && r.paidAed > 0)
    .map((r, idx) => ({
      id: `demo_pay_prev_${idx + 1}`,
      workerId: r.id,
      workerName: r.fullName,
      employeeId: r.employeeId,
      ownerUid: 'demo_preview',
      subscriptionId: `demo_sub_prev_${r.id.slice(-2)}`,
      packageName: r.pkgName,
      amountAed: r.priceAed,
      paymentMethod: (idx % 2 === 0 ? 'cash' : 'payroll_deduction') as Payment['paymentMethod'],
      receiptNumber: `RCP-PREV-${2001 + idx}`,
      recordedByUid: 'demo_preview',
      paymentDate: shiftDays(today, -30 - (idx % 5)),
      monthKey: prevMk,
    }));

  const payments: Payment[] = [...currentPayments, ...prevMonthPayments];

  const attendance: AttendanceRecord[] = rawWorkers
    .filter((r) => r.mealsTakenToday)
    .map((r) => {
      const m = r.mealsTakenToday!;
      return {
        id: `${r.id}_${today}`,
        workerId: r.id,
        workerName: r.fullName,
        employeeId: r.employeeId,
        companyName: r.company,
        department: r.dept,
        dateKey: today,
        breakfast: m.b,
        lunch: m.l,
        dinner: m.d,
        mealsTaken: (m.b ? 1 : 0) + (m.l ? 1 : 0) + (m.d ? 1 : 0),
      };
    });

  // Full 30-day rolling dailyStats for trends & charts (preserving the exact recent 7 days)
  const earlierStats: DailyStat[] = Array.from({ length: 23 }, (_, i) => {
    const offset = -29 + i;
    const b = 5 + ((i * 3) % 4);
    const l = 6 + ((i * 2) % 4);
    const d = 4 + (i % 4);
    return {
      dateKey: shiftDays(today, offset),
      breakfastCount: b,
      lunchCount: l,
      dinnerCount: d,
      totalMeals: b + l + d,
      revenueAed: i % 4 === 0 ? 420 : i % 3 === 0 ? 290 : 190,
    };
  });

  // Today totals: 8 breakfast, 7 lunch, 2 dinner = 17 total meals
  const dailyStats: DailyStat[] = [
    ...earlierStats,
    { dateKey: shiftDays(today, -6), breakfastCount: 5, lunchCount: 6, dinnerCount: 4, totalMeals: 15, revenueAed: 290 },
    { dateKey: shiftDays(today, -5), breakfastCount: 6, lunchCount: 7, dinnerCount: 5, totalMeals: 18, revenueAed: 420 },
    { dateKey: shiftDays(today, -4), breakfastCount: 6, lunchCount: 6, dinnerCount: 5, totalMeals: 17, revenueAed: 340 },
    { dateKey: shiftDays(today, -3), breakfastCount: 7, lunchCount: 7, dinnerCount: 6, totalMeals: 20, revenueAed: 420 },
    { dateKey: shiftDays(today, -2), breakfastCount: 7, lunchCount: 8, dinnerCount: 5, totalMeals: 20, revenueAed: 570 },
    { dateKey: shiftDays(today, -1), breakfastCount: 8, lunchCount: 8, dinnerCount: 6, totalMeals: 22, revenueAed: 760 },
    { dateKey: today, breakfastCount: 8, lunchCount: 7, dinnerCount: 2, totalMeals: 17, revenueAed: 420 },
  ];

  const stockItems: StockItem[] = [
    {
      id: 'demo_stk_01',
      name: 'Basmati Rice (50kg)',
      category: 'grains',
      unit: 'kg',
      quantity: 18,
      minThreshold: 40,
      unitCostAed: 5.5,
      supplier: 'Al Maya Foodstuff',
      lastRestocked: shiftDays(today, -4),
    },
    {
      id: 'demo_stk_02',
      name: 'Chicken Breast Halal',
      category: 'protein',
      unit: 'kg',
      quantity: 65,
      minThreshold: 30,
      unitCostAed: 16,
      supplier: 'Al Islami Foods',
      lastRestocked: shiftDays(today, -1),
    },
    {
      id: 'demo_stk_03',
      name: 'Cooking Oil (Sunflower)',
      category: 'spices',
      unit: 'L',
      quantity: 12,
      minThreshold: 20,
      unitCostAed: 9.2,
      supplier: 'Gulf Fresh',
      lastRestocked: shiftDays(today, -6),
    },
  ];

  const totalRevenueAed = payments.reduce((sum, p) => sum + p.amountAed, 0);

  const counters: DashboardCounter = {
    totalWorkers: workers.length,
    pendingCount: workers.filter((w) => w.applicationStatus === 'pending').length,
    approvedCount: workers.filter((w) => w.applicationStatus === 'approved').length,
    rejectedCount: workers.filter((w) => w.applicationStatus === 'rejected').length,
    correctionCount: 0,
    suspendedCount: 0,
    activeSubscriptions: subscriptions.filter((s) => s.status === 'active').length,
    totalRevenueAed,
  };

  // Build rich 15-day & 1-month+ multi-month demo mealLogs for every approved worker (including proxy samples)
  const approvedPool = rawWorkers.filter((rw) => rw.appStatus === 'approved');
  const mealLogs: MealLog[] = [];
  rawWorkers.forEach((r, wIdx) => {
    if (r.appStatus !== 'approved') return;
    const sub = subscriptions.find((s) => s.workerId === r.id);
    if (!sub) return;
    const allowed: ('breakfast' | 'lunch' | 'dinner')[] =
      sub.mealPlan === 'lunch'
        ? ['lunch']
        : sub.mealPlan === 'dinner'
          ? ['dinner']
          : sub.mealPlan === 'breakfast_lunch'
            ? ['breakfast', 'lunch']
            : sub.mealPlan === 'lunch_dinner'
              ? ['lunch', 'dinner']
              : ['breakfast', 'lunch', 'dinner'];

    // Cover full current cycle + completed previous month (15 days for 15_days plans, 30 days for 1_month plans)
    const totalHistoryDays = r.durType === '15_days' ? 28 : 48;
    const proxyPeer =
      approvedPool.find((peer) => peer.id !== r.id && peer.villa === r.villa) ||
      approvedPool.find((peer) => peer.id !== r.id);

    // 1) Today's exact meals first
    if (r.mealsTakenToday) {
      (['breakfast', 'lunch', 'dinner'] as const).forEach((mt) => {
        const flag =
          mt === 'breakfast'
            ? r.mealsTakenToday!.b
            : mt === 'lunch'
              ? r.mealsTakenToday!.l
              : r.mealsTakenToday!.d;
        if (flag) {
          mealLogs.push({
            id: `demo_ml_${r.id}_${today}_${mt}`,
            workerId: r.id,
            workerName: r.fullName,
            employeeId: r.employeeId,
            ownerUid: 'demo_preview',
            companyName: r.company,
            villaNumber: r.villa,
            roomNumber: r.room,
            subscriptionId: sub.id,
            mealPlan: sub.mealPlan,
            dateKey: today,
            mealType: mt,
            servedByUid: 'demo_staff',
            method: mt === 'lunch' ? 'qr_scan' : 'manual_id',
          });
        }
      });
    }

    // 2) Walk backwards day by day across current & previous months (with occasional realistic skips & proxy pickups)
    for (let dayOffset = -1; dayOffset >= -totalHistoryDays; dayOffset--) {
      const dk = shiftDays(today, dayOffset);
      const isOffDay = (Math.abs(dayOffset) + wIdx * 3) % 13 === 0;
      if (isOffDay) continue;

      const isCurrentSubPeriod = dayOffset >= r.startOffset;
      allowed.forEach((mt, mIdx) => {
        // Occasionally skip one meal on earlier days for realism
        if (dayOffset < -2 && (Math.abs(dayOffset) + wIdx + mIdx) % 11 === 0) return;

        const useProxy =
          Boolean(proxyPeer) &&
          (Math.abs(dayOffset) + wIdx * 2 + mIdx) % 14 === 0 &&
          mt !== 'breakfast';

        mealLogs.push({
          id: `demo_ml_${r.id}_${dk}_${mt}`,
          workerId: r.id,
          workerName: r.fullName,
          employeeId: r.employeeId,
          ownerUid: 'demo_preview',
          companyName: r.company,
          villaNumber: r.villa,
          roomNumber: r.room,
          subscriptionId: isCurrentSubPeriod ? sub.id : `demo_sub_prev_${r.id.slice(-2)}`,
          mealPlan: sub.mealPlan,
          dateKey: dk,
          mealType: mt,
          servedByUid: 'demo_staff',
          method: (Math.abs(dayOffset) + mIdx) % 3 === 0 ? 'qr_scan' : 'manual_id',
          ...(useProxy && proxyPeer
            ? {
                collectedByWorkerId: proxyPeer.id,
                collectedByEmployeeId: proxyPeer.employeeId,
                collectedByName: proxyPeer.fullName,
              }
            : {}),
        });
      });
    }
  });

  mealLogs.sort((a, b) => b.dateKey.localeCompare(a.dateKey));

  // Sync each active subscription's mealsConsumed with the exact count of current-period mealLogs
  const subMealCounts = new Map<string, number>();
  for (const log of mealLogs) {
    subMealCounts.set(log.subscriptionId, (subMealCounts.get(log.subscriptionId) || 0) + 1);
  }
  for (const sub of subscriptions) {
    if (sub.status === 'active') {
      sub.mealsConsumed = subMealCounts.get(sub.id) || 0;
    }
  }

  return {
    workers,
    subscriptions,
    dailyStats,
    payments,
    attendance,
    mealLogs,
    stockItems,
    counters,
  };
}

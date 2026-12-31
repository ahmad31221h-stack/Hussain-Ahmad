import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import { recordPayment } from '../services/cateringService';
import {
  AttendanceRecord,
  DailyStat,
  Payment,
  PaymentMethod,
  Subscription,
  Worker,
} from '../types/catering';

interface ReportsAndAttendanceProps {
  mode: 'payments' | 'attendance' | 'reports';
  lang: Lang;
  payments: Payment[];
  subscriptions: Subscription[];
  workers: Worker[];
  attendance: AttendanceRecord[];
  dailyStats: DailyStat[];
  selectedDate: string;
  canManage: boolean;
  defaultPaymentMethod?: PaymentMethod;
  onDateChange: (date: string) => void;
  onUpdated: () => void;
}

export function ReportsAndAttendance({
  mode,
  lang,
  payments,
  subscriptions,
  workers,
  attendance,
  dailyStats,
  selectedDate,
  canManage,
  defaultPaymentMethod = 'cash',
  onDateChange,
  onUpdated,
}: ReportsAndAttendanceProps) {
  const isBn = lang === 'bn';
  const [search, setSearch] = useState('');
  const [paySubView, setPaySubView] = useState<'dues' | 'ledger'>('dues');
  const [collectingSub, setCollectingSub] = useState<Subscription | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>(defaultPaymentMethod);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const dueSubs = useMemo(
    () =>
      subscriptions.filter(
        (s) => Math.max(0, Number(s.priceAed || 0) - Number(s.amountPaidAed || 0)) > 0
      ),
    [subscriptions]
  );
  const totalCollected = useMemo(
    () => payments.reduce((s, p) => s + Number(p.amountAed || 0), 0),
    [payments]
  );
  const totalBilled = useMemo(
    () => subscriptions.reduce((s, x) => s + Number(x.priceAed || 0), 0),
    [subscriptions]
  );
  const totalDue = useMemo(
    () =>
      dueSubs.reduce(
        (s, x) => s + Math.max(0, Number(x.priceAed || 0) - Number(x.amountPaidAed || 0)),
        0
      ),
    [dueSubs]
  );

  const handleCollectDue = async () => {
    if (!collectingSub) return;
    const worker = workers.find((w) => w.id === collectingSub.workerId);
    if (!worker) {
      setError('Worker record not found.');
      return;
    }
    const amt = Number(collectAmount);
    if (!amt || amt <= 0) {
      setError('Enter a valid AED amount.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await recordPayment({
        worker,
        subscription: collectingSub,
        amountAed: amt,
        paymentMethod: collectMethod,
        notes: 'Due settled from Financial Overview',
      });
      setNotice(`Collected ${formatAed(amt)} from ${worker.fullName}.`);
      setCollectingSub(null);
      setCollectAmount('');
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'payments') {
    const filteredPayments = payments.filter((p) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        p.workerName.toLowerCase().includes(q) ||
        p.employeeId.toLowerCase().includes(q) ||
        p.receiptNumber.toLowerCase().includes(q)
      );
    });
    const filteredDues = dueSubs.filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        s.workerName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.packageName.toLowerCase().includes(q)
      );
    });

    const ledgerHeaders = ['Receipt', 'Date', 'Employee ID', 'Worker', 'Package', 'Method', 'Amount AED'];
    const ledgerRows = () =>
      filteredPayments.map((p) => [
        p.receiptNumber,
        p.paymentDate,
        p.employeeId,
        p.workerName,
        p.packageName,
        p.paymentMethod,
        p.amountAed,
      ]);

    const dueHeaders = ['Employee ID', 'Worker', 'Package', 'Validity', 'Billed AED', 'Paid AED', 'Due AED', 'Status'];
    const dueRows = () =>
      filteredDues.map((s) => [
        s.employeeId,
        s.workerName,
        s.packageName,
        `${s.startDate} to ${s.endDate}`,
        s.priceAed,
        s.amountPaidAed,
        Math.max(0, s.priceAed - s.amountPaidAed),
        s.paymentStatus,
      ]);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isBn ? 'পেমেন্ট, বকেয়া ও আর্থিক রিপোর্ট' : 'Payments, Dues & Financial Control'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {isBn
                ? 'বকেয়া বিল সংগ্রহ, রসিদ ইতিহাস এবং এক্সেল/পিডিএফ আর্থিক রিপোর্ট এক্সপোর্ট করুন।'
                : 'Track billed totals, collect outstanding dues, inspect receipts, and export Excel or PDF reports.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                paySubView === 'ledger'
                  ? exportToExcel(`mesapro-payments-${todayKey()}.xlsx`, 'Payments', ledgerHeaders, ledgerRows())
                  : exportToExcel(`mesapro-dues-${todayKey()}.xlsx`, 'Outstanding Dues', dueHeaders, dueRows())
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              Excel
            </button>
            <button
              type="button"
              onClick={() =>
                paySubView === 'ledger'
                  ? exportToPdf({
                      filename: `mesapro-payments-${todayKey()}.pdf`,
                      title: 'Payment Receipts Ledger',
                      headers: ledgerHeaders,
                      rows: ledgerRows(),
                      landscape: true,
                      summary: [
                        { label: 'Total Collected', value: formatAed(totalCollected) },
                        { label: 'Total Due', value: formatAed(totalDue) },
                      ],
                    })
                  : exportToPdf({
                      filename: `mesapro-dues-${todayKey()}.pdf`,
                      title: 'Outstanding Dues Report',
                      headers: dueHeaders,
                      rows: dueRows(),
                      landscape: true,
                      summary: [
                        { label: 'Total Billed', value: formatAed(totalBilled) },
                        { label: 'Total Due', value: formatAed(totalDue) },
                      ],
                    })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <FileText className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
              PDF
            </button>
          </div>
        </div>

        {/* Financial KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Billed</span>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatAed(totalBilled)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Total Collected</span>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatAed(totalCollected)}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <span className="text-xs text-slate-500 dark:text-slate-400">Outstanding Due ({dueSubs.length})</span>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
              {formatAed(totalDue)}
            </p>
          </div>
        </div>

        {notice && <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300">{notice}</div>}
        {error && <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300">{error}</div>}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setPaySubView('dues')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
                paySubView === 'dues' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Outstanding Dues ({dueSubs.length})
            </button>
            <button
              type="button"
              onClick={() => setPaySubView('ledger')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
                paySubView === 'ledger' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Receipts Ledger ({payments.length})
            </button>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isBn ? 'রসিদ, নাম বা এমপ্লয়ি আইডি খুঁজুন...' : 'Search receipt, worker, Employee ID...'}
            className="w-full sm:max-w-sm px-3.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>

        {collectingSub && (
          <div className="bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 rounded-xl p-4 flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-teal-950 dark:text-teal-200">
              Collect due from <strong>{collectingSub.workerName}</strong>:
            </span>
            <input
              type="number"
              min={1}
              value={collectAmount}
              onChange={(e) => setCollectAmount(e.target.value)}
              placeholder="Amount AED"
              className="w-32 px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
            />
            <select
              value={collectMethod}
              onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
              className="px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="payroll_deduction">Payroll Deduction</option>
              <option value="card">Card</option>
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCollectDue()}
              className="px-4 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg"
            >
              Save Payment
            </button>
            <button
              type="button"
              onClick={() => setCollectingSub(null)}
              className="text-xs text-slate-600 dark:text-slate-400"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            {paySubView === 'dues' ? (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Package</th>
                    <th className="py-3 px-4">Validity</th>
                    <th className="py-3 px-4 text-right">Billed</th>
                    <th className="py-3 px-4 text-right">Paid</th>
                    <th className="py-3 px-4 text-right">Due</th>
                    {canManage && <th className="py-3 px-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredDues.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        No outstanding balances found.
                      </td>
                    </tr>
                  ) : (
                    filteredDues.map((s) => {
                      const due = Math.max(0, s.priceAed - s.amountPaidAed);
                      return (
                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900 dark:text-slate-100">{s.workerName}</p>
                            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{s.employeeId}</p>
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{s.packageName}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                            {s.startDate} → {s.endDate}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                            {formatAed(s.priceAed)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatAed(s.amountPaidAed)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-400">
                            {formatAed(due)}
                          </td>
                          {canManage && (
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setCollectingSub(s);
                                  setCollectAmount(String(due));
                                }}
                                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900"
                              >
                                Collect
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4">Receipt</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Worker</th>
                    <th className="py-3 px-4">Package</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        No payments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">{p.receiptNumber}</td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">{p.paymentDate}</td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-slate-100">{p.workerName}</p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{p.employeeId}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{p.packageName}</td>
                        <td className="py-3 px-4 capitalize text-xs text-slate-600 dark:text-slate-400">
                          {p.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatAed(p.amountAed)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'attendance') {
    const attHeaders = ['Date', 'Employee ID', 'Name', 'Company', 'Department', 'Breakfast', 'Lunch', 'Dinner', 'Total Meals'];
    const attRows = () =>
      attendance.map((a) => [
        a.dateKey,
        a.employeeId,
        a.workerName,
        a.companyName || '',
        a.department || '',
        a.breakfast ? 'Yes' : 'No',
        a.lunch ? 'Yes' : 'No',
        a.dinner ? 'Yes' : 'No',
        a.mealsTaken,
      ]);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isBn ? 'কর্মী উপস্থিতি (খাবার অনুযায়ী)' : 'Worker Catering Attendance'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {isBn
                ? 'প্রতিদিন কোন কর্মী কোন বেলার খাবার নিয়েছেন তার তালিকা।'
                : 'Daily breakfast, lunch, and dinner attendance automatically logged by QR Scanner.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
            />
            <button
              type="button"
              onClick={() =>
                exportToExcel(`mesapro-attendance-${selectedDate}.xlsx`, 'Attendance', attHeaders, attRows())
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              Excel
            </button>
            <button
              type="button"
              onClick={() =>
                exportToPdf({
                  filename: `mesapro-attendance-${selectedDate}.pdf`,
                  title: `Worker Catering Attendance (${selectedDate})`,
                  headers: attHeaders,
                  rows: attRows(),
                  landscape: true,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <FileText className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
              PDF
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">Worker</th>
                  <th className="py-3 px-4">Employee ID</th>
                  <th className="py-3 px-4">Company / Dept</th>
                  <th className="py-3 px-4 text-center">Breakfast</th>
                  <th className="py-3 px-4 text-center">Lunch</th>
                  <th className="py-3 px-4 text-center">Dinner</th>
                  <th className="py-3 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {attendance.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      No catering attendance logged for {selectedDate}.
                    </td>
                  </tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{a.workerName}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">{a.employeeId}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {a.companyName || '—'} · {a.department || '—'}
                      </td>
                      <td className={`py-3 px-4 text-center text-xs font-semibold ${a.breakfast ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-300'}`}>
                        {a.breakfast ? 'Served' : '—'}
                      </td>
                      <td className={`py-3 px-4 text-center text-xs font-semibold ${a.lunch ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-300'}`}>
                        {a.lunch ? 'Served' : '—'}
                      </td>
                      <td className={`py-3 px-4 text-center text-xs font-semibold ${a.dinner ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-300'}`}>
                        {a.dinner ? 'Served' : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {a.mealsTaken}
                      </td>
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

  // Reports Mode
  const repHeaders = ['Date', 'Breakfast', 'Lunch', 'Dinner', 'Total Meals', 'Revenue AED'];
  const repRows = () =>
    dailyStats.map((d) => [
      d.dateKey,
      d.breakfastCount,
      d.lunchCount,
      d.dinnerCount,
      d.totalMeals,
      d.revenueAed,
    ]);
  const revData = dailyStats.map((s) => ({
    date: s.dateKey.slice(5),
    Revenue: s.revenueAed,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'দৈনিক খাবার বিতরণ ও রাজস্ব রিপোর্ট' : 'Daily Food Distribution & Revenue Reports'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'তারিখ অনুযায়ী সকাল, দুপুর, রাতের খাবার এবং আয়ের সম্পূর্ণ এক্সেল ও পিডিএফ রিপোর্ট।'
              : 'Exportable Excel and PDF reports for daily meals and AED revenue.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToExcel(`mesapro-daily-report-${todayKey()}.xlsx`, 'Daily Report', repHeaders, repRows())
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPdf({
                filename: `mesapro-daily-report-${todayKey()}.pdf`,
                title: 'Daily Food Distribution & Revenue Report',
                headers: repHeaders,
                rows: repRows(),
                summary: [
                  { label: 'Total Collected', value: formatAed(totalCollected) },
                  { label: 'Total Due', value: formatAed(totalDue) },
                ],
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <FileText className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
            PDF
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">Daily Revenue Trend (AED)</h2>
        {revData.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            No daily report records yet.
          </div>
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Area type="monotone" dataKey="Revenue" stroke="#0f766e" fill="#ccfbf1" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Breakfast</th>
                <th className="py-3 px-4 text-right">Lunch</th>
                <th className="py-3 px-4 text-right">Dinner</th>
                <th className="py-3 px-4 text-right">Total Meals</th>
                <th className="py-3 px-4 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 font-mono tabular-nums">
              {dailyStats.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 font-sans">
                    No daily data available yet.
                  </td>
                </tr>
              ) : (
                [...dailyStats].reverse().map((s) => (
                  <tr key={s.dateKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-3 px-4 text-slate-900 dark:text-slate-100">{s.dateKey}</td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">{s.breakfastCount}</td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">{s.lunchCount}</td>
                    <td className="py-3 px-4 text-right text-slate-700 dark:text-slate-300">{s.dinnerCount}</td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 dark:text-slate-100">{s.totalMeals}</td>
                    <td className="py-3 px-4 text-right font-semibold text-teal-800 dark:text-teal-300">
                      {formatAed(s.revenueAed)}
                    </td>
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

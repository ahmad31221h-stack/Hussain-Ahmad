import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MessageSquareWarning,
  PauseCircle,
  PlayCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { exportToExcel } from '../lib/exportUtils';
import { parseFriendlyError } from '../lib/firebase';
import { todayKey } from '../lib/imageUtils';
import {
  deleteWorkerPortalRequest,
  updateWorkerPortalRequest,
} from '../services/workerPortalService';
import {
  WorkerPortalRequest,
  WorkerPortalRequestStatus,
  WorkerPortalRequestType,
} from '../types/catering';

interface WorkerPortalRequestsPanelProps {
  items: WorkerPortalRequest[];
  loading: boolean;
  isAdmin: boolean;
  canManage: boolean;
  isLocalMode?: boolean;
  onLocalItemsChange?: (next: WorkerPortalRequest[]) => void;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
}

const TYPE_META: Record<
  WorkerPortalRequestType,
  { label: string; badge: string; icon: typeof PauseCircle }
> = {
  pause_meal: {
    label: 'Pause Meal',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    icon: PauseCircle,
  },
  restart_meal: {
    label: 'Restart Meal',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    icon: PlayCircle,
  },
  complaint: {
    label: 'Complaint',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
    icon: MessageSquareWarning,
  },
};

const STATUS_STYLE: Record<WorkerPortalRequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  resolved: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
};

export function WorkerPortalRequestsPanel({
  items,
  loading,
  isAdmin,
  canManage,
  isLocalMode = false,
  onLocalItemsChange,
  onNotice,
  onError,
}: WorkerPortalRequestsPanelProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | WorkerPortalRequestType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkerPortalRequestStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<WorkerPortalRequest | null>(null);
  const [editStatus, setEditStatus] = useState<WorkerPortalRequestStatus>('pending');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const hit =
          r.employeeName.toLowerCase().includes(q) ||
          r.staffId.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          (r.category || '').toLowerCase().includes(q) ||
          (r.message || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [items, search, typeFilter, statusFilter]);

  const counts = useMemo(
    () => ({
      pending: items.filter((r) => r.status === 'pending').length,
      pause: items.filter((r) => r.type === 'pause_meal').length,
      restart: items.filter((r) => r.type === 'restart_meal').length,
      complaint: items.filter((r) => r.type === 'complaint').length,
    }),
    [items]
  );

  const handleExport = () => {
    exportToExcel(
      `worker-portal-requests-${todayKey()}.xlsx`,
      'Portal Requests',
      [
        'Reference ID',
        'Type',
        'Name',
        'Staff ID',
        'Phone',
        'Meals',
        'Effective Date',
        'Return Date',
        'Category',
        'Message',
        'Status',
        'Submitted Date',
        'Admin Notes',
      ],
      filtered.map((r) => [
        r.id,
        TYPE_META[r.type].label,
        r.employeeName,
        r.staffId,
        r.phone,
        [r.breakfast ? 'B' : null, r.lunch ? 'L' : null, r.dinner ? 'D' : null]
          .filter(Boolean)
          .join(', '),
        r.effectiveDate || '',
        r.returnDate || '',
        r.category || '',
        r.message || '',
        r.status,
        r.submittedDate,
        r.adminNotes || '',
      ])
    );
    onNotice(`Exported ${filtered.length} request(s) to Excel.`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      if (isLocalMode && onLocalItemsChange) {
        onLocalItemsChange(
          items.map((item) =>
            item.id === editing.id
              ? { ...item, status: editStatus, adminNotes: editNotes }
              : item
          )
        );
      } else {
        await updateWorkerPortalRequest(editing.id, editStatus, editNotes);
      }
      setEditing(null);
      onNotice('Request status updated.');
    } catch (err) {
      onError(parseFriendlyError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (isLocalMode && onLocalItemsChange) {
        onLocalItemsChange(items.filter((item) => item.id !== id));
      } else {
        await deleteWorkerPortalRequest(id);
      }
      setConfirmDeleteId(null);
      onNotice('Request deleted.');
    } catch (err) {
      onError(parseFriendlyError(err));
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Pending', value: counts.pending, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'Pause Requests', value: counts.pause, tone: 'text-slate-900 dark:text-white' },
          { label: 'Restart Requests', value: counts.restart, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'Complaints', value: counts.complaint, tone: 'text-rose-600 dark:text-rose-400' },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{s.label}</p>
            <p className={`text-xl font-bold mt-0.5 ${s.tone}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Staff ID, phone, message..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | WorkerPortalRequestType)}
            className="px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="all">All Types</option>
            <option value="pause_meal">Pause Meal</option>
            <option value="restart_meal">Restart Meal</option>
            <option value="complaint">Complaint</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | WorkerPortalRequestStatus)}
            className="px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0E7C3A] hover:bg-[#0B662F] text-white disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          Export Excel ({filtered.length})
        </button>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading requests...</p>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No pause, restart, or complaint submissions yet.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Workers can submit directly from the QR portal with no password required.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-3 font-semibold">Worker</th>
                  <th className="py-3 px-3 font-semibold">Details</th>
                  <th className="py-3 px-3 font-semibold">Date</th>
                  <th className="py-3 px-3 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((r) => {
                  const meta = TYPE_META[r.type];
                  const Icon = meta.icon;
                  const meals = [
                    r.breakfast ? 'B' : null,
                    r.lunch ? 'L' : null,
                    r.dinner ? 'D' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.badge}`}
                        >
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {r.employeeName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {r.staffId} · {r.phone}
                        </p>
                      </td>
                      <td className="py-3 px-3 max-w-[260px]">
                        {r.type === 'complaint' ? (
                          <>
                            <p className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
                              {r.category || 'Complaint'}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                              {r.message}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium text-slate-800 dark:text-slate-200 text-xs">
                              Meals: {meals || '—'}
                            </p>
                            {r.message && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                {r.message}
                              </p>
                            )}
                          </>
                        )}
                        {r.adminNotes && (
                          <p className="text-[11px] text-sky-700 dark:text-sky-300 mt-0.5">
                            Note: {r.adminNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-xs font-mono text-slate-700 dark:text-slate-300">
                        {r.effectiveDate || r.submittedDate}
                        {r.returnDate && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            to {r.returnDate}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold capitalize ${STATUS_STYLE[r.status]}`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(r);
                                setEditStatus(r.status);
                                setEditNotes(r.adminNotes || '');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Update
                            </button>
                          )}
                          {isAdmin &&
                            (confirmDeleteId === r.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDelete(r.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                              >
                                Confirm
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(r.id)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Update Status Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Update {TYPE_META[editing.type].label}
              </h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs sm:text-sm">
              <p className="text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white">{editing.employeeName}</strong> (
                {editing.staffId})
              </p>
              {editing.message && (
                <p className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200">
                  {editing.message}
                </p>
              )}
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Status
                </span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as WorkerPortalRequestStatus)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Admin Notes (Optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Write a note or action taken..."
                  className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </label>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0057C2] text-white disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

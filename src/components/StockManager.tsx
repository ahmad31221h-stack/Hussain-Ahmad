import React, { useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import { deleteStockItem, saveStockItem } from '../services/cateringService';
import { StockCategory, StockItem } from '../types/catering';

interface StockManagerProps {
  lang: Lang;
  items: StockItem[];
  isAdmin: boolean;
  canManage: boolean;
  onUpdated: () => void;
}

export function StockManager({ lang, items, isAdmin, canManage, onUpdated }: StockManagerProps) {
  const isBn = lang === 'bn';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<StockCategory>('grains');
  const [unit, setUnit] = useState('kg');
  const [quantity, setQuantity] = useState(0);
  const [minThreshold, setMinThreshold] = useState(25);
  const [unitCostAed, setUnitCostAed] = useState(5);
  const [supplier, setSupplier] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const totalValue = items.reduce((sum, i) => sum + i.quantity * i.unitCostAed, 0);
  const lowCount = items.filter((i) => i.quantity <= i.minThreshold).length;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('grains');
    setUnit('kg');
    setQuantity(0);
    setMinThreshold(25);
    setUnitCostAed(5);
    setSupplier('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveStockItem(editingId, {
        name,
        category,
        unit,
        quantity,
        minThreshold,
        unitCostAed,
        supplier,
        lastRestocked: todayKey(),
      });
      resetForm();
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const quickAdjust = async (item: StockItem, delta: number) => {
    setBusy(true);
    setError('');
    try {
      await saveStockItem(item.id, {
        name: item.name,
        category: item.category,
        unit: item.unit,
        quantity: Math.max(0, item.quantity + delta),
        minThreshold: item.minThreshold,
        unitCostAed: item.unitCostAed,
        supplier: item.supplier,
        lastRestocked: delta > 0 ? todayKey() : item.lastRestocked,
      });
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'ফুড স্টক ও ইনভেন্টরি ম্যানেজমেন্ট' : 'Food Stock Management'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'চাল, ডাল, মাংস, সবজি ও প্যাকেজিং উপকরণের মজুদ ও সতর্কতা পরিচালনা করুন।'
              : 'Track kitchen ingredients, minimum restock alerts, supplier costs, and daily adjustments.'}
          </p>
        </div>
        <div className="text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
          <p>
            Stock Value: <strong className="text-slate-900 dark:text-slate-100">{formatAed(totalValue)}</strong>
          </p>
          <p>
            Low Threshold: <strong className={lowCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>{lowCount} items</strong>
          </p>
        </div>
      </div>

      {error && <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300 rounded-lg">{error}</div>}

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
        {canManage && (
          <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {editingId ? 'Edit Stock Item' : 'Add Stock Item'}
            </h2>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Item name (e.g. Basmati Rice)"
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StockCategory)}
                className="px-2.5 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
              >
                <option value="grains">Grains</option>
                <option value="protein">Protein</option>
                <option value="produce">Produce</option>
                <option value="dairy">Dairy</option>
                <option value="spices">Spices/Oil</option>
                <option value="beverages">Beverages</option>
                <option value="packaging">Packaging</option>
              </select>
              <input
                type="text"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="kg / L / pcs"
                className="px-2.5 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Qty</span>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-sm border border-slate-200 dark:border-slate-800 rounded font-mono"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Min</span>
                <input
                  type="number"
                  min={0}
                  value={minThreshold}
                  onChange={(e) => setMinThreshold(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-sm border border-slate-200 dark:border-slate-800 rounded font-mono"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">AED/u</span>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={unitCostAed}
                  onChange={(e) => setUnitCostAed(Number(e.target.value))}
                  className="w-full px-2 py-1.5 text-sm border border-slate-200 dark:border-slate-800 rounded font-mono"
                />
              </label>
            </div>
            <input
              type="text"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Supplier name"
              className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                {editingId ? 'Update' : 'Save Item'}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm} className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg">
                  Cancel
                </button>
              )}
            </div>
          </form>
        )}

        <div className={`${canManage ? 'xl:col-span-3' : 'xl:col-span-4'} bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Stock</th>
                  <th className="py-3 px-4 text-right">Unit Cost</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  {canManage && <th className="py-3 px-4 text-right">Adjust</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 dark:text-slate-400 text-xs">
                      No inventory items yet. Click Initialize Catalog on the dashboard or add items.
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const low = item.quantity <= item.minThreshold;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            {low && <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                            {item.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{item.supplier || '—'}</p>
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-400 text-xs">{item.category}</td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${low ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                          {item.quantity} {item.unit}
                          <span className="block text-[11px] font-normal text-slate-400">
                            min {item.minThreshold}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatAed(item.unitCostAed)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatAed(item.quantity * item.unitCostAed)}
                        </td>
                        {canManage && (
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => void quickAdjust(item, -10)}
                              className="px-2 py-1 text-xs border border-slate-200 dark:border-slate-800 rounded hover:bg-slate-100 dark:hover:bg-slate-800 font-mono"
                            >
                              -10
                            </button>
                            <button
                              type="button"
                              onClick={() => void quickAdjust(item, 25)}
                              className="px-2 py-1 text-xs bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 rounded hover:bg-teal-100 font-mono"
                            >
                              +25
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setName(item.name);
                                setCategory(item.category);
                                setUnit(item.unit);
                                setQuantity(item.quantity);
                                setMinThreshold(item.minThreshold);
                                setUnitCostAed(item.unitCostAed);
                                setSupplier(item.supplier || '');
                              }}
                              className="px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            >
                              Edit
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() =>
                                  void deleteStockItem(item.id)
                                    .then(onUpdated)
                                    .catch((err) => setError(parseFriendlyError(err)))
                                }
                                className="text-rose-600 hover:text-rose-800 align-middle"
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

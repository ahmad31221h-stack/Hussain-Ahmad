import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed } from '../lib/imageUtils';
import { deletePackage, savePackage } from '../services/cateringService';
import {
  DurationType,
  FoodPackage,
  MEAL_PLAN_META,
  MealPlan,
} from '../types/catering';

interface PackagesManagerProps {
  lang: Lang;
  packages: FoodPackage[];
  isAdmin: boolean;
  onUpdated: () => void;
}

export function PackagesManager({ lang, packages, isAdmin, onUpdated }: PackagesManagerProps) {
  const isBn = lang === 'bn';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [durationType, setDurationType] = useState<DurationType>('30_days');
  const [durationDays, setDurationDays] = useState(30);
  const [mealPlan, setMealPlan] = useState<MealPlan>('all_meals');
  const [priceAed, setPriceAed] = useState(750);
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setNameBn('');
    setDurationType('30_days');
    setDurationDays(30);
    setMealPlan('all_meals');
    setPriceAed(750);
    setDescription('');
    setActive(true);
  };

  const loadForEdit = (pkg: FoodPackage) => {
    setEditingId(pkg.id);
    setName(pkg.name);
    setNameBn(pkg.nameBn || '');
    setDurationType(pkg.durationType);
    setDurationDays(pkg.durationDays);
    setMealPlan(pkg.mealPlan);
    setPriceAed(pkg.priceAed);
    setDescription(pkg.description || '');
    setActive(pkg.active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      setError(
        isBn
          ? 'ডেমো বা লোকাল প্রিভিউ মোডে প্যাকেজ পরিবর্তন করা যায় না। লাইভ অ্যাডমিন লগইন করুন।'
          : 'Package changes are disabled in demo/local preview mode. Sign in with a live admin account.'
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      await savePackage(editingId, {
        name,
        nameBn,
        durationType,
        durationDays,
        mealPlan,
        priceAed,
        description,
        active,
      });
      resetForm();
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      await deletePackage(id);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {isBn ? 'ফুড প্যাকেজ ও মূল্য নির্ধারণ' : 'Food Subscription Packages'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {isBn
            ? 'প্যাকেজের দাম, খাবারের সংখ্যা এবং মেয়াদ পরিবর্তন করুন।'
            : 'Configure package durations, meal combinations, meal totals, and AED pricing.'}
        </p>
      </div>

      {error && <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300 rounded-lg">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Form */}
        <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            {editingId
              ? isBn
                ? 'প্যাকেজ সম্পাদনা'
                : 'Edit Package'
              : isBn
                ? 'নতুন প্যাকেজ তৈরি'
                : 'Create New Package'}
          </h2>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Package Name (EN) *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Package Name (বাংলা)</span>
            <input
              type="text"
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Duration Type</span>
              <select
                value={durationType}
                onChange={(e) => {
                  const dt = e.target.value as DurationType;
                  setDurationType(dt);
                  if (dt === '15_days') setDurationDays(15);
                  if (dt === '30_days' || dt === '1_month') setDurationDays(30);
                }}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
              >
                <option value="15_days">15 Days</option>
                <option value="30_days">30 Days</option>
                <option value="1_month">1 Month</option>
                <option value="custom">Custom</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Days *</span>
              <input
                type="number"
                min={1}
                max={366}
                required
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Meal Plan *</span>
            <select
              value={mealPlan}
              onChange={(e) => setMealPlan(e.target.value as MealPlan)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
            >
              {Object.entries(MEAL_PLAN_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label} ({v.mealsPerDay}/day)
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Price (AED) *</span>
            <input
              type="number"
              min={0}
              step="0.5"
              required
              value={priceAed}
              onChange={(e) => setPriceAed(Number(e.target.value))}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Description</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
            />
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Active and selectable during worker registration
          </label>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={busy || !isAdmin}
              className="flex-1 py-2 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-60"
            >
              {editingId ? (isBn ? 'আপডেট' : 'Update Package') : isBn ? 'প্যাকেজ যোগ করুন' : 'Save Package'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Package List */}
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
          {packages.map((pkg) => {
            const meta = MEAL_PLAN_META[pkg.mealPlan];
            return (
              <div key={pkg.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
                <div className="h-32 bg-slate-100 dark:bg-slate-800">
                  <img src={meta.image} alt={pkg.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{pkg.name}</h3>
                      <span className="font-mono tabular-nums font-bold text-teal-800 dark:text-teal-300 text-sm">
                        {formatAed(pkg.priceAed)}
                      </span>
                    </div>
                    {pkg.nameBn && <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{pkg.nameBn}</p>}
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-2">
                      {pkg.durationDays} days · {pkg.mealsPerDay}/day · {pkg.totalMeals} total meals
                    </p>
                    <p className="text-xs mt-1 text-slate-500 dark:text-slate-400">
                      Status:{' '}
                      <strong className={pkg.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                        {pkg.active ? 'Active' : 'Disabled'}
                      </strong>
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => loadForEdit(pkg)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 disabled:opacity-50"
                    >
                      Edit pricing & duration
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(pkg.id)}
                        className="text-xs text-rose-600 hover:text-rose-800 inline-flex items-center gap-1"
                        aria-label={`Delete ${pkg.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  BillingCycle,
  CURRENCY_META,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  normalizeNumericInput,
  Subscription,
  SubscriptionStatus,
} from '../types';
import { isValidISODate } from '../lib/dateUtils';

interface SubscriptionModalProps {
  open: boolean;
  initialSubscription: Subscription | null;
  defaultDate: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (data: Omit<Subscription, 'id'>, existingId?: string) => void;
}

export function SubscriptionModal({
  open,
  initialSubscription,
  defaultDate,
  currency,
  onClose,
  onSave,
}: SubscriptionModalProps) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Monthly');
  const [category, setCategory] = useState<ExpenseCategory>('Bills');
  const [nextRenewalDate, setNextRenewalDate] = useState(defaultDate);
  const [status, setStatus] = useState<SubscriptionStatus>('Active');
  const [reminderDays, setReminderDays] = useState('7');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialSubscription) {
      setName(initialSubscription.name);
      setAmount(String(initialSubscription.amount));
      setBillingCycle(initialSubscription.billingCycle);
      setCategory(initialSubscription.category);
      setNextRenewalDate(initialSubscription.nextRenewalDate);
      setStatus(initialSubscription.status);
      setReminderDays(String(initialSubscription.reminderDays || 7));
      setNote(initialSubscription.note ?? '');
    } else {
      setName('');
      setAmount('');
      setBillingCycle('Monthly');
      setCategory('Bills');
      setNextRenewalDate(defaultDate);
      setStatus('Active');
      setReminderDays('7');
      setNote('');
    }
    setError(null);
  }, [open, initialSubscription, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Enter a subscription name.');
      return;
    }
    const numAmount = Number(amount);
    if (!amount || !Number.isFinite(numAmount) || numAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!isValidISODate(nextRenewalDate)) {
      setError('Enter a valid renewal date.');
      return;
    }
    const rem = Number(reminderDays);
    onSave(
      {
        name: name.trim(),
        amount: Math.round(numAmount * 100) / 100,
        billingCycle,
        category,
        nextRenewalDate,
        status,
        reminderDays: Number.isFinite(rem) && rem > 0 ? Math.round(rem) : 7,
        note: note.trim() || undefined,
      },
      initialSubscription?.id
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-t-2xl sm:rounded-xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="sub-modal-title" className="font-display text-lg font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            {initialSubscription ? 'Edit subscription' : 'Add subscription'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Name</span>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Netflix, Spotify, iCloud"
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Amount ({CURRENCY_META[currency].symbol})
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => {
                  const next = normalizeNumericInput(e.target.value);
                  if (e.target.value !== next) e.target.value = next;
                  setAmount(next);
                }}
                placeholder="0"
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A] tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Billing cycle
              </span>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              >
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              >
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Next renewal date
              </span>
              <input
                type="date"
                required
                value={nextRenewalDate}
                onChange={(e) => setNextRenewalDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Warn days before
              </span>
              <input
                type="number"
                min="1"
                max="60"
                value={reminderDays}
                onChange={(e) => {
                  const next = normalizeNumericInput(e.target.value);
                  if (e.target.value !== next) e.target.value = next;
                  setReminderDays(next);
                }}
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A] tabular-nums"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
              Note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Shared family plan, UPI autopay"
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </label>

          {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#323A5C] dark:text-[#D5DCF2] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] font-semibold transition-colors"
            >
              {initialSubscription ? 'Save changes' : 'Add subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

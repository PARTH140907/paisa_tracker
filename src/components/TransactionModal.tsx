import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  Category,
  CURRENCY_META,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  normalizeNumericInput,
  Transaction,
  TransactionType,
} from '../types';
import { isValidISODate } from '../lib/dateUtils';

interface TransactionModalProps {
  open: boolean;
  initialTransaction: Transaction | null;
  defaultDate: string;
  currency: CurrencyCode;
  onClose: () => void;
  onSave: (data: Omit<Transaction, 'id'>, existingId?: string) => void;
}

export function TransactionModal({
  open,
  initialTransaction,
  defaultDate,
  currency,
  onClose,
  onSave,
}: TransactionModalProps) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialTransaction) {
      setType(initialTransaction.type);
      setAmount(String(initialTransaction.amount));
      setCategory(initialTransaction.category);
      setDate(initialTransaction.date);
      setNote(initialTransaction.note);
      setIsRecurring(Boolean(initialTransaction.isRecurring));
    } else {
      setType('expense');
      setAmount('');
      setCategory('Food');
      setDate(defaultDate);
      setNote('');
      setIsRecurring(false);
    }
    setError(null);
  }, [open, initialTransaction, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType === 'income') {
      setCategory('Income');
      setIsRecurring(false);
    } else if (category === 'Income') {
      setCategory('Food');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!amount || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!isValidISODate(date)) {
      setError('Choose a valid date (YYYY-MM-DD).');
      return;
    }
    onSave(
      {
        type,
        amount: Math.round(numericAmount * 100) / 100,
        category: type === 'income' ? 'Income' : category,
        date,
        note: note.trim() || (type === 'income' ? 'Income' : category),
        isRecurring: type === 'expense' ? isRecurring : false,
        subscriptionId: initialTransaction?.subscriptionId,
      },
      initialTransaction?.id
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-[2px] p-0 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-t-2xl sm:rounded-xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 id="tx-modal-title" className="font-display text-lg font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            {initialTransaction ? 'Edit transaction' : 'Add transaction'}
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
          {/* Type Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#E8EFFC] dark:bg-[#232A46]">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                type === 'expense'
                  ? 'bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] shadow-xs'
                  : 'text-[#5C6480] dark:text-[#9CA5C4]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                type === 'income'
                  ? 'bg-white dark:bg-[#171B30] text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-[#5C6480] dark:text-[#9CA5C4]'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Amount ({CURRENCY_META[currency].symbol})
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                autoFocus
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
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Date</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              />
            </label>
          </div>

          {type === 'expense' && (
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block">
            <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Note</span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={type === 'income' ? 'e.g. Monthly stipend, freelance payout' : 'e.g. Groceries, metro card, lunch'}
              className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </label>

          {type === 'expense' && (
            <label className="flex items-start gap-2.5 cursor-pointer pt-0.5">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span className="text-xs text-[#5C6480] dark:text-[#9CA5C4] leading-snug">
                <strong className="font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
                  Recurring fixed expense
                </strong>{' '}
                (e.g., rent or utility bill). Excluded from daily variable pacing in Month-End Forecast.
              </span>
            </label>
          )}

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
              {initialTransaction ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

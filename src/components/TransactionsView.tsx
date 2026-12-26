import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Category,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  formatMoney,
  Transaction,
  TransactionType,
} from '../types';
import { formatDisplayDate, formatMonthLabel, getMonthKey } from '../lib/dateUtils';

interface TransactionsViewProps {
  transactions: Transaction[];
  selectedMonthKey: string;
  currency: CurrencyCode;
  onAdd: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onExportCsv: () => void;
}

type SortField = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export function TransactionsView({
  transactions,
  selectedMonthKey,
  currency,
  onAdd,
  onEdit,
  onDelete,
  onExportCsv,
}: TransactionsViewProps) {
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | Category>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('date_desc');

  const hasCustomDates = dateFrom.length > 0 || dateTo.length > 0;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (!hasCustomDates && scope === 'month' && getMonthKey(tx.date) !== selectedMonthKey) {
          return false;
        }
        if (dateFrom && tx.date < dateFrom) return false;
        if (dateTo && tx.date > dateTo) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (q) {
          const hay = `${tx.note} ${tx.category} ${tx.type} ${tx.date}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'date_asc':
            return a.date.localeCompare(b.date);
          case 'amount_desc':
            return b.amount - a.amount;
          case 'amount_asc':
            return a.amount - b.amount;
          case 'date_desc':
          default:
            return b.date.localeCompare(a.date);
        }
      });
  }, [transactions, scope, selectedMonthKey, searchQuery, typeFilter, categoryFilter, dateFrom, dateTo, hasCustomDates, sortBy]);

  const totals = useMemo(() => {
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const hasActiveFilters =
    searchQuery.length > 0 || typeFilter !== 'all' || categoryFilter !== 'all' || hasCustomDates;

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Scope Segmented Control */}
          <div className="inline-flex items-center p-1 rounded-lg bg-[#E8EFFC] dark:bg-[#1E243D] self-start">
            <button
              type="button"
              onClick={() => {
                setScope('month');
                setDateFrom('');
                setDateTo('');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'month' && !hasCustomDates
                  ? 'bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] shadow-xs'
                  : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {formatMonthLabel(selectedMonthKey, 'short')}
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                scope === 'all' || hasCustomDates
                  ? 'bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] shadow-xs'
                  : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              All time
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add transaction
            </button>
          </div>
        </div>

        {/* Search & Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search note, category, or date..."
              aria-label="Search transactions"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
              aria-label="Filter by type"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            >
              <option value="all">All types</option>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | Category)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="Income">Income</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="From date"
              title="From date"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="To date"
              title="To date"
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
          </div>
        </div>

        {/* Filter Summary & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
            <span>
              <strong className="font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                {filtered.length}
              </strong>{' '}
              entry{filtered.length === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              In:{' '}
              <strong className="font-mono font-medium text-emerald-700 dark:text-emerald-400">
                {formatMoney(totals.income, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Out:{' '}
              <strong className="font-mono font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
                {formatMoney(totals.expense, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Net:{' '}
              <strong
                className={`font-mono font-medium ${
                  totals.net >= 0
                    ? 'text-[#3F4B8A] dark:text-[#96AEF8]'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {totals.net >= 0 ? '+' : ''}
                {formatMoney(totals.net, currency)}
              </strong>
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[#3F4B8A] dark:text-[#96AEF8] font-medium hover:underline ml-1"
              >
                <X className="w-3 h-3" />
                Clear filters
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-1.5 text-[#5C6480] dark:text-[#9CA5C4]">
            <ArrowDownUp className="w-3.5 h-3.5" />
            <span className="sr-only">Sort transactions</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortField)}
              className="bg-transparent font-medium text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none"
            >
              <option value="date_desc">Newest first</option>
              <option value="date_asc">Oldest first</option>
              <option value="amount_desc">Highest amount</option>
              <option value="amount_asc">Lowest amount</option>
            </select>
          </label>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
              No matching transactions
            </p>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1">
              {hasActiveFilters
                ? 'Try clearing your search or widening the date range.'
                : `No entries found for ${formatMonthLabel(selectedMonthKey)}.`}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48]"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAdd}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add transaction
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-sm min-w-[600px]">
              <thead>
                <tr className="border-b border-[#E2E8F4] dark:border-[#2A3150] bg-[#E8EFFC] dark:bg-[#232A46] text-left text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                  <th className="py-3 pl-5 pr-4">Date</th>
                  <th className="py-3 pr-4">Note</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 pr-5 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1FA] dark:divide-[#232A44]">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#F5F8FD] dark:hover:bg-[#1E243D] transition-colors"
                  >
                    <td className="py-3 pl-5 pr-4 font-mono text-xs text-[#5C6480] dark:text-[#9CA5C4] whitespace-nowrap tabular-nums">
                      {formatDisplayDate(tx.date, true)}
                    </td>
                    <td className="py-3 pr-4 text-[#1B1F3B] dark:text-[#EEF1F8]">
                      <span className="block max-w-[280px] truncate">
                        {tx.note}
                        {tx.isRecurring && (
                          <span className="ml-2 text-xs text-[#3F4B8A] dark:text-[#96AEF8]">
                            · Recurring
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#5C6480] dark:text-[#9CA5C4] whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 pr-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-[#5C6480] dark:text-[#9CA5C4]'
                        }
                      >
                        {tx.type === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#1B1F3B] dark:text-[#EEF1F8]'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatMoney(tx.amount, currency)}
                    </td>
                    <td className="py-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit ${tx.note}`}
                          className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(tx)}
                          aria-label={`Delete ${tx.note}`}
                          className="p-2 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import {
  BudgetSettings,
  CURRENCY_META,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  formatMoney,
  normalizeNumericInput,
} from '../types';
import { formatMonthLabel } from '../lib/dateUtils';
import { MonthlySummary } from '../lib/finance';

interface BudgetsViewProps {
  summary: MonthlySummary;
  budgets: BudgetSettings;
  currency: CurrencyCode;
  onUpdateBudgets: (next: BudgetSettings) => void;
}

export function BudgetsView({
  summary,
  budgets,
  currency,
  onUpdateBudgets,
}: BudgetsViewProps) {
  const [draftOverall, setDraftOverall] = useState<string>(String(budgets.overallMonthly));
  const [draftCategories, setDraftCategories] = useState<Record<ExpenseCategory, string>>(() => ({
    Food: String(budgets.categories.Food),
    Travel: String(budgets.categories.Travel),
    Rent: String(budgets.categories.Rent),
    Shopping: String(budgets.categories.Shopping),
    Bills: String(budgets.categories.Bills),
    Other: String(budgets.categories.Other),
  }));
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraftOverall(String(budgets.overallMonthly));
    setDraftCategories({
      Food: String(budgets.categories.Food),
      Travel: String(budgets.categories.Travel),
      Rent: String(budgets.categories.Rent),
      Shopping: String(budgets.categories.Shopping),
      Bills: String(budgets.categories.Bills),
      Other: String(budgets.categories.Other),
    });
  }, [budgets]);

  const sym = CURRENCY_META[currency].symbol;
  const sumOfCategories = EXPENSE_CATEGORIES.reduce(
    (s, c) => s + (budgets.categories[c] ?? 0),
    0
  );

  const handleOverallBlur = () => {
    const num = Number(draftOverall);
    if (Number.isFinite(num) && num >= 0 && Math.round(num) !== budgets.overallMonthly) {
      onUpdateBudgets({ ...budgets, overallMonthly: Math.round(num) });
      setSavedNotice('Overall budget updated — carry-over recalculated.');
      setTimeout(() => setSavedNotice(null), 2400);
    } else {
      setDraftOverall(String(budgets.overallMonthly));
    }
  };

  const handleCategoryChange = (cat: ExpenseCategory, rawValue: string) => {
    setDraftCategories((prev) => ({ ...prev, [cat]: normalizeNumericInput(rawValue) }));
  };

  const handleCategoryCommit = (cat: ExpenseCategory) => {
    const num = Number(draftCategories[cat]);
    if (Number.isFinite(num) && num >= 0 && Math.round(num) !== budgets.categories[cat]) {
      onUpdateBudgets({
        ...budgets,
        categories: {
          ...budgets.categories,
          [cat]: Math.round(num),
        },
      });
      setSavedNotice(`${cat} budget saved.`);
      setTimeout(() => setSavedNotice(null), 2200);
    } else {
      setDraftCategories((prev) => ({ ...prev, [cat]: String(budgets.categories[cat]) }));
    }
  };

  const handleSyncOverallToCategories = () => {
    onUpdateBudgets({ ...budgets, overallMonthly: sumOfCategories });
    setDraftOverall(String(sumOfCategories));
    setSavedNotice('Overall budget matched to category total.');
    setTimeout(() => setSavedNotice(null), 2400);
  };

  return (
    <div className="space-y-6">
      {/* Overall Monthly Budget & Safe-to-Spend Hero Card */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="font-display text-lg font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Overall budget · {formatMonthLabel(summary.monthKey)}
              </h2>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  summary.overallStatus === 'exceeded'
                    ? 'text-red-700 dark:text-red-400'
                    : summary.overallStatus === 'warning'
                    ? 'text-[#9C780B] dark:text-[#FDE078]'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {summary.overallStatus === 'exceeded' || summary.overallStatus === 'warning' ? (
                  <AlertTriangle className="w-3.5 h-3.5" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                {summary.overallStatus === 'exceeded'
                  ? `Exceeded (${Math.round(summary.percentUsed)}%)`
                  : summary.overallStatus === 'warning'
                  ? `Warning · ${Math.round(summary.percentUsed)}% used`
                  : `On track · ${Math.round(summary.percentUsed)}% used`}
              </span>
            </div>

            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] max-w-xl">
              Alerts trigger automatically at <strong>80%</strong> (warning) and <strong>100%</strong> (exceeded).
              {budgets.carryOverEnabled
                ? ` Carry-over is active from ${formatMonthLabel(summary.earliestMonthKey, 'short')}.`
                : ' Carry-over is currently turned off.'}
            </p>

            {/* Overall Progress Bar */}
            <div className="pt-2">
              <div className="h-2.5 w-full rounded-full bg-[#E8EFFC] dark:bg-[#232A46] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    summary.overallStatus === 'exceeded'
                      ? 'bg-red-600'
                      : summary.overallStatus === 'warning'
                      ? 'bg-[#FDE078]'
                      : 'bg-[#3F4B8A] dark:bg-[#96AEF8]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.percentUsed))}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                <span>
                  Spent <strong className="font-mono text-[#1B1F3B] dark:text-[#EEF1F8]">{formatMoney(summary.spent, currency)}</strong> of{' '}
                  <strong className="font-mono text-[#1B1F3B] dark:text-[#EEF1F8]">{formatMoney(summary.effectiveBudget, currency)}</strong>
                </span>
                <span>
                  Safe to spend:{' '}
                  <strong className="font-mono text-[#3F4B8A] dark:text-[#96AEF8]">
                    {formatMoney(summary.safeToSpendDaily, currency)} / day
                  </strong>
                  {summary.daysLeftInMonth > 0 ? ` (${summary.daysLeftInMonth}d left)` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls */}
          <div className="lg:w-72 shrink-0 space-y-3 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-6">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Base monthly overall limit
              </span>
              <div className="mt-1 relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 font-mono">
                  {sym}
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  placeholder="0"
                  value={draftOverall}
                  onChange={(e) => {
                    const next = normalizeNumericInput(e.target.value);
                    if (e.target.value !== next) e.target.value = next;
                    setDraftOverall(next);
                  }}
                  onBlur={handleOverallBlur}
                  onKeyDown={(e) => e.key === 'Enter' && handleOverallBlur()}
                  className="w-full pl-8 pr-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A] tabular-nums"
                />
              </div>
            </label>

            {sumOfCategories !== budgets.overallMonthly && (
              <button
                type="button"
                onClick={handleSyncOverallToCategories}
                className="text-xs font-medium text-[#3F4B8A] dark:text-[#96AEF8] hover:underline"
              >
                Match sum of categories ({formatMoney(sumOfCategories, currency)})
              </button>
            )}

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-[#323A5C] dark:text-[#D5DCF2]">
                Enable monthly carry-over
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={budgets.carryOverEnabled}
                onClick={() =>
                  onUpdateBudgets({ ...budgets, carryOverEnabled: !budgets.carryOverEnabled })
                }
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#96AEF8] ${
                  budgets.carryOverEnabled ? 'bg-[#3F4B8A] dark:bg-[#96AEF8]' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                    budgets.carryOverEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
            {savedNotice && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{savedNotice}</p>
            )}
          </div>
        </div>
      </section>

      {/* Per-Category Budgets Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Category budgets
          </h3>
          <span className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
            Total base limits: {formatMoney(sumOfCategories, currency)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {summary.categoryMetrics.map((metric) => (
            <div
              key={metric.category}
              className={`bg-white dark:bg-[#171B30] border rounded-xl p-5 space-y-3.5 ${
                metric.status === 'exceeded'
                  ? 'border-red-300 dark:border-red-900/70'
                  : metric.status === 'warning'
                  ? 'border-amber-300 dark:border-amber-900/70'
                  : 'border-[#E2E8F4] dark:border-[#2A3150]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-semibold text-sm text-[#1B1F3B] dark:text-[#EEF1F8]">
                  {metric.category}
                </h4>
                <span
                  className={`text-xs font-medium ${
                    metric.status === 'exceeded'
                      ? 'text-red-700 dark:text-red-400'
                      : metric.status === 'warning'
                      ? 'text-[#9C780B] dark:text-[#FDE078]'
                      : metric.status === 'unbudgeted'
                      ? 'text-[#5C6480] dark:text-[#9CA5C4]'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {metric.status === 'exceeded'
                    ? `Exceeded · ${Math.round(metric.percentUsed)}%`
                    : metric.status === 'warning'
                    ? `Warning · ${Math.round(metric.percentUsed)}%`
                    : metric.status === 'unbudgeted'
                    ? 'No limit'
                    : `On track · ${Math.round(metric.percentUsed)}%`}
                </span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#E8EFFC] dark:bg-[#232A46] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    metric.status === 'exceeded'
                      ? 'bg-red-600'
                      : metric.status === 'warning'
                      ? 'bg-[#FDE078]'
                      : 'bg-[#3F4B8A] dark:bg-[#96AEF8]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, metric.percentUsed))}%` }}
                />
              </div>

              <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">
                  Spent{' '}
                  <strong className="font-mono text-[#1B1F3B] dark:text-[#EEF1F8]">
                    {formatMoney(metric.spent, currency)}
                  </strong>
                </span>
                <span
                  className={`font-mono font-medium ${
                    metric.remaining < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {metric.remaining >= 0
                    ? `${formatMoney(metric.remaining, currency)} left`
                    : `${formatMoney(Math.abs(metric.remaining), currency)} over`}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[#5C6480] dark:text-[#9CA5C4] min-w-0">
                  <span className="whitespace-nowrap">Base:</span>
                  <div className="relative w-28">
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 font-mono text-slate-400">
                      {sym}
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={250}
                      placeholder="0"
                      aria-label={`${metric.category} monthly budget`}
                      value={draftCategories[metric.category]}
                      onChange={(e) => {
                        const next = normalizeNumericInput(e.target.value);
                        if (e.target.value !== next) e.target.value = next;
                        handleCategoryChange(metric.category, next);
                      }}
                      onBlur={() => handleCategoryCommit(metric.category)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCategoryCommit(metric.category)}
                      className="w-full pl-6 pr-2 py-1 text-xs font-mono rounded-md border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A] tabular-nums"
                    />
                  </div>
                </label>

                {budgets.carryOverEnabled && metric.carryOverIn !== 0 && (
                  <span
                    className={`font-mono text-[11px] whitespace-nowrap tabular-nums ${
                      metric.carryOverIn > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {metric.carryOverIn > 0 ? '+' : ''}
                    {formatMoney(metric.carryOverIn, currency)} carry
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Month-by-Month Carry-Over Ledger */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F4] dark:border-[#2A3150] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Carry-over recalculation ledger
            </h3>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-0.5 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              Editing or deleting any past transaction automatically updates every later month below.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-[#E2E8F4] dark:border-[#2A3150] bg-[#E8EFFC] dark:bg-[#232A46] text-left text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                <th className="py-3 pl-5 pr-4">Month</th>
                <th className="py-3 pr-4 text-right">Base budget</th>
                <th className="py-3 pr-4 text-right">Carried in</th>
                <th className="py-3 pr-4 text-right">Effective budget</th>
                <th className="py-3 pr-4 text-right">Actual spent</th>
                <th className="py-3 pr-5 text-right">Carry-over out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1FA] dark:divide-[#232A44]">
              {summary.ledger.map((row) => {
                const isSelected = row.monthKey === summary.monthKey;
                return (
                  <tr
                    key={row.monthKey}
                    className={
                      isSelected
                        ? 'bg-[#E8EFFC]/65 dark:bg-[#232A46]/70 font-medium'
                        : 'hover:bg-[#F5F8FD] dark:hover:bg-[#1E243D]'
                    }
                  >
                    <td className="py-3 pl-5 pr-4 text-[#1B1F3B] dark:text-[#EEF1F8] whitespace-nowrap">
                      {row.label}
                      {isSelected && (
                        <span className="ml-2 text-xs text-[#3F4B8A] dark:text-[#96AEF8]">
                          · Viewing
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums whitespace-nowrap">
                      {formatMoney(row.baseBudget, currency)}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-mono text-xs tabular-nums whitespace-nowrap ${
                        !budgets.carryOverEnabled || row.carryOverIn === 0
                          ? 'text-slate-400'
                          : row.carryOverIn > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {!budgets.carryOverEnabled
                        ? 'Off'
                        : row.carryOverIn > 0
                        ? `+${formatMoney(row.carryOverIn, currency)}`
                        : formatMoney(row.carryOverIn, currency)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums whitespace-nowrap">
                      {formatMoney(row.effectiveBudget, currency)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums whitespace-nowrap">
                      {formatMoney(row.spent, currency)}
                    </td>
                    <td
                      className={`py-3 pr-5 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        row.carryOverOut >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-700 dark:text-red-400'
                      }`}
                    >
                      {row.carryOverOut >= 0 ? '+' : ''}
                      {formatMoney(row.carryOverOut, currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

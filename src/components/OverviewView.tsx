import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_COLORS,
  CurrencyCode,
  formatMoney,
  NavTab,
  Subscription,
  ThemeMode,
  Transaction,
} from '../types';
import { formatDisplayDate, formatMonthLabel } from '../lib/dateUtils';
import { MonthlySummary } from '../lib/finance';

interface OverviewViewProps {
  summary: MonthlySummary;
  recentTransactions: Transaction[];
  currency: CurrencyCode;
  theme: ThemeMode;
  carryOverEnabled: boolean;
  onNavigate: (tab: NavTab) => void;
  onAddTransaction: () => void;
  onLoadDemo: () => void;
  onMarkSubPaid: (sub: Subscription) => void;
  hasAnyData: boolean;
}

export function OverviewView({
  summary,
  recentTransactions,
  currency,
  theme,
  carryOverEnabled,
  onNavigate,
  onAddTransaction,
  onLoadDemo,
  onMarkSubPaid,
  hasAnyData,
}: OverviewViewProps) {
  const [showFormula, setShowFormula] = useState(false);

  const axisColor = theme === 'dark' ? '#9CA5C4' : '#5C6480';
  const gridColor = theme === 'dark' ? '#252C48' : '#EDF1FA';
  const tooltipBg = theme === 'dark' ? '#1A1F36' : '#FFFFFF';
  const tooltipBorder = theme === 'dark' ? '#2E375C' : '#E2E8F4';

  const categoryChartData = summary.categoryMetrics
    .filter((c) => c.spent > 0)
    .map((c) => ({
      name: c.category,
      value: Math.round(c.spent),
      budget: Math.round(c.effectiveBudget),
      color: CATEGORY_COLORS[c.category],
      percent: summary.spent > 0 ? Math.round((c.spent / summary.spent) * 100) : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const topCategoriesData = summary.categoryMetrics
    .filter((c) => c.spent > 0 || c.effectiveBudget > 0 || c.baseBudget > 0)
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 6)
    .map((c) => {
      const rawEffective = Math.round(c.effectiveBudget);
      const base = Math.round(c.baseBudget);
      const isDepletedByCarryOver = rawEffective <= 0 && base > 0;
      return {
        category: c.category,
        spent: Math.round(c.spent),
        budget: rawEffective > 0 ? rawEffective : base > 0 ? base : 0,
        rawEffectiveBudget: rawEffective,
        baseBudget: base,
        carryOverIn: Math.round(c.carryOverIn),
        isDepletedByCarryOver,
        color: CATEGORY_COLORS[c.category],
        status: c.status,
      };
    });

  const primaryInsight = summary.insights[0];
  const secondaryInsights = summary.insights.slice(1, 3);
  const urgentRenewals = [...summary.overdueRenewals, ...summary.upcomingRenewals].slice(0, 4);

  if (!hasAnyData) {
    return (
      <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden max-w-2xl mx-auto mt-6">
        <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-6 py-3">
          <span className="text-xs font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Welcome to Paisa Tracker
          </span>
        </div>
        <div className="p-8 sm:p-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#E8EFFC] dark:bg-[#252C48] text-[#3F4B8A] dark:text-[#96AEF8]">
            <CalendarClock className="w-6 h-6" />
          </div>
          <h2 className="font-display text-xl font-extrabold text-[#1B1F3B] dark:text-[#EEF1F8]">
            No expenses or subscriptions tracked yet
          </h2>
          <p className="mt-2 text-sm text-[#5C6480] dark:text-[#9CA5C4] max-w-md mx-auto">
            Add your first transaction to see safe-to-spend daily limits, carry-over budgets, renewal alerts, and month-end spending forecasts—or load realistic sample data right away.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddTransaction}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:text-[#111424] text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add First Transaction
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] text-[#1B1F3B] dark:text-[#EEF1F8] text-sm font-medium transition-colors whitespace-nowrap"
            >
              Load Demo Data
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Proactive Smart Insight Strip */}
      {primaryInsight && (
        <section
          aria-label="Smart insights"
          className={`rounded-xl border px-4 py-3.5 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
            primaryInsight.severity === 'danger'
              ? 'bg-[#FFF1F1] border-[#F9C6C6] text-[#4A1C1C] dark:bg-red-950/30 dark:border-red-900/60 dark:text-red-100'
              : primaryInsight.severity === 'warning'
              ? 'bg-[#FFF9E3] border-[#F5DF8C] text-[#463607] dark:bg-amber-950/30 dark:border-amber-900/60 dark:text-amber-100'
              : primaryInsight.severity === 'positive'
              ? 'bg-[#ECFAF7] border-[#B6E8DF] text-[#163D36] dark:bg-emerald-950/30 dark:border-emerald-900/60 dark:text-emerald-100'
              : 'bg-[#E8EFFC] border-[#D1DDF7] text-[#1B1F3B] dark:bg-[#222944] dark:border-[#2F395E] dark:text-[#EEF1F8]'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 shrink-0">
              {primaryInsight.severity === 'danger' || primaryInsight.severity === 'warning' ? (
                <AlertTriangle
                  className={`w-4 h-4 ${
                    primaryInsight.severity === 'danger'
                      ? 'text-[#C24141] dark:text-[#F9A2A2]'
                      : 'text-[#A8820E] dark:text-[#FDE078]'
                  }`}
                />
              ) : primaryInsight.severity === 'positive' ? (
                <CheckCircle2 className="w-4 h-4 text-[#258068] dark:text-[#7CE0D3]" />
              ) : (
                <Info className="w-4 h-4 text-[#3F4B8A] dark:text-[#96AEF8]" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-snug">{primaryInsight.title}</p>
              <p className="text-xs opacity-85 mt-0.5 leading-relaxed">{primaryInsight.detail}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('budgets')}
            className="self-start md:self-center inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:opacity-75 whitespace-nowrap shrink-0"
          >
            Review budgets
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}

      {/* Signature Pastel KPI Summary Row (echoing Screenshot #3's crisp bottom strip) */}
      <section
        aria-label="Monthly overview metrics"
        className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden"
      >
        <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Budget Summary · {formatMonthLabel(summary.monthKey)}
          </span>
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5" />
            Forecast math
            {showFormula ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E8EEF8] dark:divide-[#262E4C]">
          {/* KPI 1: Safe to Spend */}
          <div className="p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Safe to spend daily
              </span>
              <span
                className={`text-xs font-semibold ${
                  summary.overallStatus === 'exceeded'
                    ? 'text-[#C24141] dark:text-[#F9A2A2]'
                    : summary.overallStatus === 'warning'
                    ? 'text-[#A07A0E] dark:text-[#FDE078]'
                    : 'text-[#258068] dark:text-[#7CE0D3]'
                }`}
              >
                {summary.overallStatus === 'exceeded'
                  ? 'Exceeded'
                  : summary.overallStatus === 'warning'
                  ? 'Warning'
                  : 'On track'}
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
              {formatMoney(summary.safeToSpendDaily, currency)}
              <span className="text-xs font-sans font-normal text-[#5C6480] dark:text-[#9CA5C4] ml-1">
                / day
              </span>
            </p>
            <div className="mt-3 space-y-1.5">
              <div className="h-2 w-full rounded-full bg-[#EEF2FA] dark:bg-[#232A46] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    summary.overallStatus === 'exceeded'
                      ? 'bg-[#F9A2A2]'
                      : summary.overallStatus === 'warning'
                      ? 'bg-[#FDE078]'
                      : 'bg-[#7CE0D3]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, summary.percentUsed))}%` }}
                />
              </div>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                {summary.remainingBudget >= 0
                  ? `${formatMoney(summary.remainingBudget, currency)} left`
                  : `Over by ${formatMoney(Math.abs(summary.remainingBudget), currency)}`}
                {summary.daysLeftInMonth > 0 ? ` · ${summary.daysLeftInMonth}d left` : ' · Closed'}
              </p>
            </div>
          </div>

          {/* KPI 2: Month-End Forecast */}
          <div className="p-5 flex flex-col justify-between xl:border-t-0">
            <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
              {summary.forecast.mode === 'closed' ? 'Final monthly spend' : 'Month-end forecast'}
            </span>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
              {formatMoney(summary.forecast.projectedTotal, currency)}
            </p>
            <div className="mt-3 space-y-1">
              <p
                className={`text-xs font-semibold tabular-nums ${
                  summary.forecast.projectedVariance > 0
                    ? 'text-[#C24141] dark:text-[#F9A2A2]'
                    : 'text-[#258068] dark:text-[#7CE0D3]'
                }`}
              >
                {summary.forecast.projectedVariance > 0
                  ? `${formatMoney(summary.forecast.projectedVariance, currency)} over budget`
                  : `${formatMoney(Math.abs(summary.forecast.projectedVariance), currency)} under budget`}
              </p>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                Effective {formatMoney(summary.effectiveBudget, currency)}
                {carryOverEnabled && summary.carryOverIn !== 0
                  ? ` (${summary.carryOverIn > 0 ? '+' : ''}${formatMoney(summary.carryOverIn, currency)})`
                  : ''}
              </p>
            </div>
          </div>

          {/* KPI 3: Dedicated Monthly Subscription Burn */}
          <button
            type="button"
            onClick={() => onNavigate('subscriptions')}
            className="text-left p-5 flex flex-col justify-between hover:bg-[#F7F9FE] dark:hover:bg-[#1E243D] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#96AEF8]"
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Subscription burn
              </span>
              <span className="text-xs font-medium text-[#3F4B8A] dark:text-[#96AEF8] tabular-nums">
                {summary.activeSubscriptionCount} active
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
              {formatMoney(summary.monthlySubscriptionBurn, currency)}
              <span className="text-xs font-sans font-normal text-[#5C6480] dark:text-[#9CA5C4] ml-1">
                / mo
              </span>
            </p>
            <div className="mt-3 space-y-1">
              <p
                className={`text-xs font-semibold ${
                  summary.overdueRenewals.length > 0
                    ? 'text-[#C24141] dark:text-[#F9A2A2]'
                    : summary.upcomingRenewals.length > 0
                    ? 'text-[#A07A0E] dark:text-[#FDE078]'
                    : 'text-[#5C6480] dark:text-[#9CA5C4]'
                }`}
              >
                {summary.overdueRenewals.length > 0
                  ? `${summary.overdueRenewals.length} overdue · ${summary.upcomingRenewals.length} due soon`
                  : summary.upcomingRenewals.length > 0
                  ? `${summary.upcomingRenewals.length} due within 7 days`
                  : 'No renewals due soon'}
              </p>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                {formatMoney(summary.annualSubscriptionBurn, currency)} / year
              </p>
            </div>
          </button>

          {/* KPI 4: Cashflow */}
          <div className="p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Net cashflow
              </span>
              <span className="text-xs font-mono text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                {summary.savingsRate !== null ? `${Math.round(summary.savingsRate)}% saved` : '—'}
              </span>
            </div>
            <p
              className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums ${
                summary.net >= 0
                  ? 'text-[#1B1F3B] dark:text-[#EEF1F8]'
                  : 'text-[#C24141] dark:text-[#F9A2A2]'
              }`}
            >
              {summary.net >= 0 ? '+' : ''}
              {formatMoney(summary.net, currency)}
            </p>
            <div className="mt-3 space-y-1">
              <div className="flex items-center gap-3 text-xs tabular-nums">
                <span className="inline-flex items-center gap-1 font-medium text-[#258068] dark:text-[#7CE0D3]">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                  {formatMoney(summary.income, currency, { compact: true })}
                </span>
                <span className="inline-flex items-center gap-1 text-[#5C6480] dark:text-[#9CA5C4]">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  {formatMoney(summary.spent, currency, { compact: true })}
                </span>
              </div>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                {summary.percentUsed.toFixed(0)}% of effective budget used
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Expandable Month-End Forecast Formula Proof */}
      {showFormula && (
        <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
          <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Month-End Forecast Calculation
            </h3>
            <button
              type="button"
              onClick={() => setShowFormula(false)}
              className="text-xs font-medium text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap"
            >
              Hide
            </button>
          </div>
          <div className="p-5">
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4]">
              Formula: (Non-recurring spend so far ÷ Day of month × Days in month) + All recurring expenses &amp; subscriptions for the month
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-[#E8EEF8] dark:border-[#262E4C] text-xs">
              <div>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Non-recurring so far</span>
                <p className="font-mono text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] mt-0.5 tabular-nums">
                  {formatMoney(summary.forecast.nonRecurringSoFar, currency)}
                </p>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">
                  Day {summary.forecast.dayOfMonth} of {summary.forecast.daysInMonth}
                </span>
              </div>
              <div>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Projected non-recurring</span>
                <p className="font-mono text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] mt-0.5 tabular-nums">
                  {formatMoney(summary.forecast.projectedNonRecurring, currency)}
                </p>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Linear pace to month end</span>
              </div>
              <div>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Recurring &amp; subscriptions</span>
                <p className="font-mono text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] mt-0.5 tabular-nums">
                  {formatMoney(summary.forecast.totalRecurringForMonth, currency)}
                </p>
                <span className="text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
                  {formatMoney(summary.forecast.recurringTransactionsMonth, currency)} logged +{' '}
                  {formatMoney(summary.forecast.unloggedActiveSubscriptions, currency)} upcoming subs
                </span>
              </div>
              <div>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Projected total</span>
                <p className="font-mono text-sm font-semibold text-[#3F4B8A] dark:text-[#96AEF8] mt-0.5 tabular-nums">
                  {formatMoney(summary.forecast.projectedTotal, currency)}
                </p>
                <span className="text-[#5C6480] dark:text-[#9CA5C4]">Duplicates auto-excluded</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Charts Row: Pastel Bar Trend + Pastel Donut (mirroring Screenshot #3!) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Chart 1: Monthly Income vs Expense Grouped Bars (#96AEF8 Periwinkle & #7CE0D3 Mint) */}
        <div className="xl:col-span-7 bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden flex flex-col">
          <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Monthly Income vs. Expense
            </h2>
            <div className="flex items-center gap-4 text-xs text-[#3F4B8A] dark:text-[#CFD7F2]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#96AEF8] inline-block" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7CE0D3] inline-block" />
                Expense
              </span>
            </div>
          </div>
          <div className="p-5 flex-1">
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.trendData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
                  />
                  <Tooltip
                    cursor={{ fill: theme === 'dark' ? 'rgba(150,174,248,0.08)' : 'rgba(150,174,248,0.12)' }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      formatMoney(Number(value), currency),
                      name === 'income' ? 'Income' : 'Expense',
                    ]}
                  />
                  <Bar dataKey="income" fill="#96AEF8" radius={[5, 5, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" fill="#7CE0D3" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Chart 2: Category Breakdown Pastel Donut */}
        <div className="xl:col-span-5 bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden flex flex-col">
          <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Spending Breakdown
            </h2>
            <span className="text-xs text-[#5C6480] dark:text-[#9CA5C4]">
              {formatMonthLabel(summary.monthKey, 'short')}
            </span>
          </div>
          <div className="p-5 flex-1 flex flex-col">
            {categoryChartData.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-sm text-[#5C6480] dark:text-[#9CA5C4] min-h-[230px]">
                No expenses recorded in {formatMonthLabel(summary.monthKey, 'short')}.
              </div>
            ) : (
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="relative h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={86}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {categoryChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: tooltipBg,
                          borderColor: tooltipBorder,
                          borderRadius: 10,
                          fontSize: 12,
                        }}
                        formatter={(value: unknown) => [formatMoney(Number(value), currency), 'Spent']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4]">Total</span>
                    <span className="font-mono text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
                      {formatMoney(summary.spent, currency, { compact: true })}
                    </span>
                  </div>
                </div>

                <ul className="space-y-2.5 text-xs">
                  {categoryChartData.map((entry) => (
                    <li key={entry.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0 text-[#1B1F3B] dark:text-[#DCE3F5]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] shrink-0">
                        {entry.percent}%
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Third Row: Pastel Horizontal Category Bars + Upcoming Renewals */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-6 bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden flex flex-col">
          <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Top Categories vs. Budget
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgets')}
              className="text-xs font-semibold text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap shrink-0"
            >
              Adjust limits
            </button>
          </div>
          <div className="p-5 flex-1 flex flex-col">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#5C6480] dark:text-[#9CA5C4] mb-3">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#F6CC46] inline-block shrink-0" />
                Budget
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#3B9E7B] inline-block shrink-0" />
                Spent (within budget)
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#E05252] inline-block shrink-0" />
                Spent (overspent)
              </span>
            </div>
            <div className="h-[230px] min-h-[230px] w-full">
              <ResponsiveContainer width="100%" height={230}>
                <BarChart
                  data={topCategoriesData}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: axisColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatMoney(Number(v), currency, { compact: true })}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={68}
                    tick={{ fill: axisColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: theme === 'dark' ? 'rgba(150,174,248,0.08)' : 'rgba(150,174,248,0.12)' }}
                    contentStyle={{
                      backgroundColor: tooltipBg,
                      borderColor: tooltipBorder,
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                    formatter={(
                      value: unknown,
                      name: unknown,
                      item: { payload?: (typeof topCategoriesData)[number] }
                    ) => {
                      const row = item?.payload;
                      if (name === 'spent') {
                        const isOver = row ? row.spent > row.rawEffectiveBudget : false;
                        return [
                          formatMoney(Number(value), currency),
                          isOver ? 'Spent (overspent)' : 'Spent (within budget)',
                        ];
                      }
                      if (row?.isDepletedByCarryOver) {
                        return [
                          `${formatMoney(row.rawEffectiveBudget, currency)} (base ${formatMoney(row.baseBudget, currency)}, carry-over ${formatMoney(row.carryOverIn, currency)})`,
                          'Effective Budget',
                        ];
                      }
                      return [formatMoney(Number(value), currency), 'Effective Budget'];
                    }}
                  />
                  <Bar
                    dataKey="budget"
                    fill="#F6CC46"
                    isAnimationActive={false}
                    radius={[0, 4, 4, 0]}
                    barSize={10}
                  />
                  <Bar dataKey="spent" isAnimationActive={false} radius={[0, 4, 4, 0]} barSize={10}>
                    {topCategoriesData.map((entry) => (
                      <Cell
                        key={`spent-${entry.category}`}
                        fill={entry.spent > entry.rawEffectiveBudget ? '#E05252' : '#3B9E7B'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Upcoming Renewals */}
        <div className="xl:col-span-6 bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden flex flex-col">
          <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
              Upcoming &amp; Overdue Renewals
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('subscriptions')}
              className="text-xs font-semibold text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap shrink-0"
            >
              View all
            </button>
          </div>

          <div className="p-5 flex-1 flex flex-col">
            {urgentRenewals.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="w-6 h-6 text-[#258068] dark:text-[#7CE0D3] mb-2" />
                <p className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                  All clear on renewals
                </p>
                <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1">
                  No active subscriptions are overdue or renewing in the next 7 days.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#EDF1FA] dark:divide-[#262E4C] flex-1">
                {urgentRenewals.map(({ subscription, daysUntil, isOverdue }) => (
                  <li
                    key={subscription.id}
                    className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] truncate">
                        {subscription.name}
                      </p>
                      <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-0.5 flex flex-wrap items-center gap-x-1.5">
                        <span>{subscription.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDisplayDate(subscription.nextRenewalDate)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            isOverdue
                              ? 'text-[#C24141] dark:text-[#F9A2A2]'
                              : 'text-[#A07A0E] dark:text-[#FDE078]'
                          }`}
                        >
                          {isOverdue
                            ? `Overdue by ${Math.abs(daysUntil)}d`
                            : daysUntil === 0
                            ? 'Due today'
                            : `Due in ${daysUntil}d`}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
                        {formatMoney(subscription.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkSubPaid(subscription)}
                        className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#E8EFFC] hover:bg-[#1B1F3B] hover:text-white dark:bg-[#252C48] dark:text-[#EEF1F8] dark:hover:bg-[#96AEF8] dark:hover:text-[#111424] text-[#1B1F3B] transition-colors whitespace-nowrap"
                      >
                        Mark paid
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Secondary Quick Insights Strip */}
      {secondaryInsights.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {secondaryInsights.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150]"
            >
              <TrendingUp
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  item.severity === 'danger'
                    ? 'text-[#C24141] dark:text-[#F9A2A2]'
                    : item.severity === 'warning'
                    ? 'text-[#A07A0E] dark:text-[#FDE078]'
                    : 'text-[#3F4B8A] dark:text-[#96AEF8]'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                  {item.title}
                </p>
                <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">{item.detail}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Recent Transactions Table */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
        <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('transactions')}
            className="text-xs font-semibold text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap shrink-0"
          >
            All transactions
          </button>
        </div>
        <div className="p-5">
          {recentTransactions.length === 0 ? (
            <p className="text-sm text-[#5C6480] dark:text-[#9CA5C4] py-6 text-center">
              No transactions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm min-w-[520px]">
                <thead>
                  <tr className="border-b border-[#E8EEF8] dark:border-[#262E4C] text-left text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                    <th className="pb-2.5 pr-4">Date</th>
                    <th className="pb-2.5 pr-4">Description</th>
                    <th className="pb-2.5 pr-4">Category</th>
                    <th className="pb-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F3FA] dark:divide-[#232A44]">
                  {recentTransactions.slice(0, 6).map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#F5F8FD] dark:hover:bg-[#1E243D] transition-colors"
                    >
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#5C6480] dark:text-[#9CA5C4] whitespace-nowrap tabular-nums">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-2.5 pr-4 text-[#1B1F3B] dark:text-[#EEF1F8]">
                        <span className="truncate block max-w-[260px]">
                          {tx.note}
                          {tx.isRecurring && (
                            <span className="ml-2 text-xs text-[#5C6480] dark:text-[#9CA5C4]">
                              · Recurring
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-[#5C6480] dark:text-[#9CA5C4] whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td
                        className={`py-2.5 text-right font-mono text-sm font-semibold whitespace-nowrap tabular-nums ${
                          tx.type === 'income'
                            ? 'text-[#258068] dark:text-[#7CE0D3]'
                            : 'text-[#1B1F3B] dark:text-[#EEF1F8]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { CurrencyCode, formatMoney, Subscription } from '../types';
import { formatDisplayDate } from '../lib/dateUtils';
import { MonthlySummary } from '../lib/finance';

interface SubscriptionsViewProps {
  summary: MonthlySummary;
  todayDate: string;
  currency: CurrencyCode;
  onAdd: () => void;
  onEdit: (sub: Subscription) => void;
  onDelete: (sub: Subscription) => void;
  onToggleStatus: (sub: Subscription) => void;
  onMarkPaid: (sub: Subscription) => void;
  onExportCsv: () => void;
}

export function SubscriptionsView({
  summary,
  todayDate,
  currency,
  onAdd,
  onEdit,
  onDelete,
  onToggleStatus,
  onMarkPaid,
  onExportCsv,
}: SubscriptionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Paused'>('all');

  const filteredAlerts = summary.subscriptionAlerts.filter((item) =>
    statusFilter === 'all' ? true : item.subscription.status === statusFilter
  );

  const urgentCount = summary.overdueRenewals.length + summary.upcomingRenewals.length;
  const urgentTotal = [...summary.overdueRenewals, ...summary.upcomingRenewals].reduce(
    (s, a) => s + a.subscription.amount,
    0
  );

  return (
    <div className="space-y-6">
      {/* Summary KPI Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Dedicated Total Monthly Subscription Burn Card */}
        <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
            Total monthly subscription burn
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
            {formatMoney(summary.monthlySubscriptionBurn, currency)}
            <span className="text-xs font-sans font-normal text-[#5C6480] dark:text-[#9CA5C4] ml-1">
              / month
            </span>
          </p>
          <p className="mt-1.5 text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
            {formatMoney(summary.annualSubscriptionBurn, currency)} / year · Yearly plans amortized ÷ 12
          </p>
        </div>

        {/* Upcoming Renewal Exposure */}
        <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
            Due soon &amp; overdue
          </span>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.overdueRenewals.length > 0
                ? 'text-red-700 dark:text-red-400'
                : summary.upcomingRenewals.length > 0
                ? 'text-[#9C780B] dark:text-[#FDE078]'
                : 'text-[#1B1F3B] dark:text-[#EEF1F8]'
            }`}
          >
            {formatMoney(urgentTotal, currency)}
          </p>
          <p className="mt-1.5 text-xs text-[#5C6480] dark:text-[#9CA5C4]">
            {urgentCount === 0
              ? `Nothing due in the next 7 days from ${formatDisplayDate(todayDate)}`
              : `${summary.overdueRenewals.length} overdue · ${summary.upcomingRenewals.length} renewing within 7 days`}
          </p>
        </div>

        {/* Active vs Paused */}
        <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5">
          <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
            Tracked plans
          </span>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
            {summary.activeSubscriptionCount}{' '}
            <span className="text-xs font-sans font-normal text-[#5C6480] dark:text-[#9CA5C4]">
              active
            </span>
          </p>
          <p className="mt-1.5 text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
            {summary.pausedSubscriptionCount} paused (excluded from burn &amp; forecast)
          </p>
        </div>
      </section>

      {/* Renewal Alert Callout */}
      {urgentCount > 0 && (
        <section className="rounded-xl border border-[#F5DF8C] bg-[#FFF9E3] dark:border-amber-900/60 dark:bg-amber-950/25 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[#9C780B] dark:text-[#FDE078] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-amber-950 dark:text-amber-100">
                Action needed before auto-debit
              </p>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80 mt-0.5">
                {[...summary.overdueRenewals, ...summary.upcomingRenewals]
                  .slice(0, 4)
                  .map(
                    (a) =>
                      `${a.subscription.name} (${
                        a.isOverdue
                          ? `overdue ${Math.abs(a.daysUntil)}d`
                          : a.daysUntil === 0
                          ? 'today'
                          : `in ${a.daysUntil}d`
                      })`
                  )
                  .join(' · ')}
              </p>
            </div>
          </div>
          <span className="text-xs text-amber-900/80 dark:text-amber-200/80 whitespace-nowrap shrink-0">
            Based on {formatDisplayDate(todayDate, true)}
          </span>
        </section>
      )}

      {/* Toolbar + Table */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl overflow-hidden">
        <div className="p-4 sm:px-5 border-b border-[#E2E8F4] dark:border-[#2A3150] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#E8EFFC] dark:bg-[#1E243D] self-start">
            {(['all', 'Active', 'Paused'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] shadow-xs'
                    : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {status === 'all' ? 'All plans' : status}
              </button>
            ))}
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
              Add subscription
            </button>
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
              No subscriptions found
            </p>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1">
              Add recurring services like streaming, cloud storage, or memberships to get warned before renewal.
            </p>
            <button
              type="button"
              onClick={onAdd}
              className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add subscription
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-sm min-w-[740px]">
              <thead>
                <tr className="border-b border-[#E2E8F4] dark:border-[#2A3150] bg-[#E8EFFC] dark:bg-[#232A46] text-left text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                  <th className="py-3 pl-5 pr-4">Subscription</th>
                  <th className="py-3 pr-4">Cycle &amp; cost</th>
                  <th className="py-3 pr-4 text-right">Monthly eq.</th>
                  <th className="py-3 pr-4">Next renewal</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1FA] dark:divide-[#232A44]">
                {filteredAlerts.map(({ subscription: sub, daysUntil, monthlyEquivalent, isOverdue, isDueSoon }) => (
                  <tr
                    key={sub.id}
                    className={`transition-colors ${
                      sub.status === 'Paused'
                        ? 'opacity-65 hover:opacity-100 hover:bg-slate-50/60 dark:hover:bg-slate-800/25'
                        : isOverdue
                        ? 'bg-red-50/35 dark:bg-red-950/15 hover:bg-red-50/60 dark:hover:bg-red-950/25'
                        : isDueSoon
                        ? 'bg-amber-50/35 dark:bg-amber-950/15 hover:bg-amber-50/60 dark:hover:bg-amber-950/25'
                        : 'hover:bg-[#F5F8FD] dark:hover:bg-[#1E243D]'
                    }`}
                  >
                    <td className="py-3 pl-5 pr-4">
                      <p className="font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">{sub.name}</p>
                      <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                        {sub.category}
                        {sub.note ? ` · ${sub.note}` : ''}
                      </p>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span className="font-mono font-medium text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
                        {formatMoney(sub.amount, currency)}
                      </span>
                      <span className="text-xs text-[#5C6480] dark:text-[#9CA5C4] ml-1">
                        / {sub.billingCycle === 'Monthly' ? 'mo' : 'yr'}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      {formatMoney(monthlyEquivalent, currency)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span className="font-mono text-xs text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
                        {formatDisplayDate(sub.nextRenewalDate, true)}
                      </span>
                      <p
                        className={`text-xs mt-0.5 ${
                          sub.status === 'Paused'
                            ? 'text-[#5C6480] dark:text-[#9CA5C4]'
                            : isOverdue
                            ? 'text-red-700 dark:text-red-400 font-medium'
                            : isDueSoon
                            ? 'text-[#9C780B] dark:text-[#FDE078] font-medium'
                            : 'text-[#5C6480] dark:text-[#9CA5C4]'
                        }`}
                      >
                        {sub.status === 'Paused'
                          ? 'On hold'
                          : isOverdue
                          ? `Overdue by ${Math.abs(daysUntil)}d`
                          : daysUntil === 0
                          ? 'Due today'
                          : `In ${daysUntil} days`}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          sub.status === 'Active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-[#5C6480] dark:text-[#9CA5C4]'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {sub.status === 'Active' && (
                          <button
                            type="button"
                            onClick={() => onMarkPaid(sub)}
                            title="Log payment as expense and advance renewal date"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E8F4] dark:border-[#2A3150] text-xs font-medium text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/70 dark:hover:bg-[#252C48] transition-colors"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#3F4B8A] dark:text-[#96AEF8]" />
                            Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleStatus(sub)}
                          aria-label={sub.status === 'Active' ? `Pause ${sub.name}` : `Resume ${sub.name}`}
                          title={sub.status === 'Active' ? 'Pause subscription' : 'Resume subscription'}
                          className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          {sub.status === 'Active' ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(sub)}
                          aria-label={`Edit ${sub.name}`}
                          className="p-2 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(sub)}
                          aria-label={`Delete ${sub.name}`}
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
      </section>
    </div>
  );
}

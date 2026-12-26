import { useState } from 'react';
import { ChevronLeft, ChevronRight, PencilLine } from 'lucide-react';
import {
  BudgetSettings,
  CurrencyCode,
  Subscription,
  ThemeMode,
  Transaction,
} from '../types';
import { formatMonthLabel, shiftMonth } from '../lib/dateUtils';
import { MonthlySummary } from '../lib/finance';
import { OverviewView } from '../components/OverviewView';
import { TransactionsView } from '../components/TransactionsView';
import { SubscriptionsView } from '../components/SubscriptionsView';
import { BudgetsView } from '../components/BudgetsView';

type ResultSubTab = 'overview' | 'budgets' | 'transactions' | 'subscriptions';

interface ResultsPageProps {
  summary: MonthlySummary;
  transactions: Transaction[];
  recentTransactions: Transaction[];
  budgets: BudgetSettings;
  todayDate: string;
  selectedMonthKey: string;
  currency: CurrencyCode;
  theme: ThemeMode;
  hasAnyData: boolean;
  onChangeMonth: (nextMonthKey: string) => void;
  onGoToDataEntry: () => void;
  onUpdateBudgets: (next: BudgetSettings) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onAddSubscription: () => void;
  onEditSubscription: (sub: Subscription) => void;
  onDeleteSubscription: (sub: Subscription) => void;
  onToggleSubStatus: (sub: Subscription) => void;
  onMarkSubPaid: (sub: Subscription) => void;
  onExportTransactions: () => void;
  onExportSubscriptions: () => void;
  onLoadDemo: () => void;
}

const SUB_TABS: Array<{ id: ResultSubTab; label: string }> = [
  { id: 'overview', label: 'Overview & Charts' },
  { id: 'budgets', label: 'Budgets & Carry-Over' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'subscriptions', label: 'Renewals' },
];

export function ResultsPage({
  summary,
  transactions,
  recentTransactions,
  budgets,
  todayDate,
  selectedMonthKey,
  currency,
  theme,
  hasAnyData,
  onChangeMonth,
  onGoToDataEntry,
  onUpdateBudgets,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onAddSubscription,
  onEditSubscription,
  onDeleteSubscription,
  onToggleSubStatus,
  onMarkSubPaid,
  onExportTransactions,
  onExportSubscriptions,
  onLoadDemo,
}: ResultsPageProps) {
  const [subTab, setSubTab] = useState<ResultSubTab>('overview');

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Month Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] self-start">
          {SUB_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[#E8EFFC] text-[#1B1F3B] dark:bg-[#272F50] dark:text-[#EEF1F8]'
                  : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-[#1B1F3B] dark:hover:text-[#EEF1F8]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-lg px-1 py-1">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonthKey, -1))}
              aria-label="Previous month"
              className="p-1 rounded hover:bg-[#E8EFFC] dark:hover:bg-[#252C48]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="min-w-[84px] text-center tabular-nums">
              {formatMonthLabel(selectedMonthKey, 'short')}
            </span>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonthKey, 1))}
              aria-label="Next month"
              className="p-1 rounded hover:bg-[#E8EFFC] dark:hover:bg-[#252C48]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onGoToDataEntry}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-white dark:bg-[#171B30] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors whitespace-nowrap"
          >
            <PencilLine className="w-3.5 h-3.5 text-[#3F4B8A] dark:text-[#96AEF8]" />
            Edit My Data
          </button>
        </div>
      </div>

      {/* Active Result View */}
      {subTab === 'overview' && (
        <OverviewView
          summary={summary}
          recentTransactions={recentTransactions}
          currency={currency}
          theme={theme}
          carryOverEnabled={budgets.carryOverEnabled}
          onNavigate={(tab) => {
            if (tab === 'settings') {
              onGoToDataEntry();
            } else {
              setSubTab(tab);
            }
          }}
          onAddTransaction={onAddTransaction}
          onLoadDemo={onLoadDemo}
          onMarkSubPaid={onMarkSubPaid}
          hasAnyData={hasAnyData}
        />
      )}

      {subTab === 'budgets' && (
        <BudgetsView
          key={`${budgets.overallMonthly}-${budgets.carryOverEnabled}`}
          summary={summary}
          budgets={budgets}
          currency={currency}
          onUpdateBudgets={onUpdateBudgets}
        />
      )}

      {subTab === 'transactions' && (
        <TransactionsView
          transactions={transactions}
          selectedMonthKey={selectedMonthKey}
          currency={currency}
          onAdd={onAddTransaction}
          onEdit={onEditTransaction}
          onDelete={onDeleteTransaction}
          onExportCsv={onExportTransactions}
        />
      )}

      {subTab === 'subscriptions' && (
        <SubscriptionsView
          summary={summary}
          todayDate={todayDate}
          currency={currency}
          onAdd={onAddSubscription}
          onEdit={onEditSubscription}
          onDelete={onDeleteSubscription}
          onToggleStatus={onToggleSubStatus}
          onMarkPaid={onMarkSubPaid}
          onExportCsv={onExportSubscriptions}
        />
      )}
    </div>
  );
}

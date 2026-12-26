import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  BillingCycle,
  BudgetSettings,
  Category,
  CsvImportSummary,
  CURRENCY_META,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  formatMoney,
  normalizeNumericInput,
  Subscription,
  SubscriptionStatus,
  Transaction,
  TransactionType,
} from '../types';
import { formatDisplayDate, getRealTodayISO, isValidISODate } from '../lib/dateUtils';
import {
  downloadTextFile,
  getSampleTransactionsCsv,
  importTransactionsFromCsv,
} from '../lib/csv';

interface DataEntryPageProps {
  budgets: BudgetSettings;
  settings: AppSettings;
  transactions: Transaction[];
  subscriptions: Subscription[];
  savingBusy: boolean;
  onSaveBudgets: (next: BudgetSettings) => Promise<void>;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onAddTransaction: (data: Omit<Transaction, 'id'>) => Promise<void>;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onAddSubscription: (data: Omit<Subscription, 'id'>) => Promise<void>;
  onEditSubscription: (sub: Subscription) => void;
  onDeleteSubscription: (sub: Subscription) => void;
  onToggleSubStatus: (sub: Subscription) => Promise<void>;
  onImportTransactions: (newTxs: Transaction[], summary: CsvImportSummary) => Promise<void>;
  onExportTransactions: () => void;
  onExportSubscriptions: () => void;
  onLoadDemo: () => Promise<void>;
  onRequestClearAll: () => void;
  onViewResults: () => void;
}

export function DataEntryPage({
  budgets,
  settings,
  transactions,
  subscriptions,
  savingBusy,
  onSaveBudgets,
  onSaveSettings,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onAddSubscription,
  onEditSubscription,
  onDeleteSubscription,
  onToggleSubStatus,
  onImportTransactions,
  onExportTransactions,
  onExportSubscriptions,
  onLoadDemo,
  onRequestClearAll,
  onViewResults,
}: DataEntryPageProps) {
  // Draft budget state stored as strings so clearing an input never injects a leading "0" (e.g. "050000")
  // and so we never write to Firestore on every keystroke.
  const [draftOverallStr, setDraftOverallStr] = useState<string>(String(budgets.overallMonthly));
  const [draftCategoryStrs, setDraftCategoryStrs] = useState<Record<ExpenseCategory, string>>(() => ({
    Food: String(budgets.categories.Food),
    Travel: String(budgets.categories.Travel),
    Rent: String(budgets.categories.Rent),
    Shopping: String(budgets.categories.Shopping),
    Bills: String(budgets.categories.Bills),
    Other: String(budgets.categories.Other),
  }));
  const [draftCarryOver, setDraftCarryOver] = useState<boolean>(budgets.carryOverEnabled);
  const [draftToday, setDraftToday] = useState(settings.todayDate);
  const [draftCurrency, setDraftCurrency] = useState<CurrencyCode>(settings.currency);
  const [budgetSavedMsg, setBudgetSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftOverallStr(String(budgets.overallMonthly));
    setDraftCategoryStrs({
      Food: String(budgets.categories.Food),
      Travel: String(budgets.categories.Travel),
      Rent: String(budgets.categories.Rent),
      Shopping: String(budgets.categories.Shopping),
      Bills: String(budgets.categories.Bills),
      Other: String(budgets.categories.Other),
    });
    setDraftCarryOver(budgets.carryOverEnabled);
  }, [budgets]);

  useEffect(() => {
    setDraftToday(settings.todayDate);
    setDraftCurrency(settings.currency);
  }, [settings.todayDate, settings.currency]);

  // Quick Add Transaction form
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState<Category>('Food');
  const [txDate, setTxDate] = useState(settings.todayDate);
  const [txNote, setTxNote] = useState('');
  const [txRecurring, setTxRecurring] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);

  // Quick Add Subscription form
  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subCycle, setSubCycle] = useState<BillingCycle>('Monthly');
  const [subCategory, setSubCategory] = useState<ExpenseCategory>('Bills');
  const [subNextDate, setSubNextDate] = useState(settings.todayDate);
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('Active');
  const [subError, setSubError] = useState<string | null>(null);

  // CSV Import
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteText, setPasteText] = useState('');
  const [importSummary, setImportSummary] = useState<CsvImportSummary | null>(null);
  const [showErrors, setShowErrors] = useState(true);

  const sym = CURRENCY_META[draftCurrency].symbol;
  const realToday = getRealTodayISO();
  const parseNonNeg = (val: string) => {
    const n = Number(val);
    return val.trim() !== '' && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
  };
  const draftOverallNum = parseNonNeg(draftOverallStr);
  const categorySum = EXPENSE_CATEGORIES.reduce(
    (s, c) => s + parseNonNeg(draftCategoryStrs[c]),
    0
  );

  const handleSaveBudgetAndPrefs = async () => {
    const nextBudgets: BudgetSettings = {
      overallMonthly: draftOverallNum,
      categories: {
        Food: parseNonNeg(draftCategoryStrs.Food),
        Travel: parseNonNeg(draftCategoryStrs.Travel),
        Rent: parseNonNeg(draftCategoryStrs.Rent),
        Shopping: parseNonNeg(draftCategoryStrs.Shopping),
        Bills: parseNonNeg(draftCategoryStrs.Bills),
        Other: parseNonNeg(draftCategoryStrs.Other),
      },
      carryOverEnabled: draftCarryOver,
    };
    setDraftOverallStr(String(nextBudgets.overallMonthly));
    setDraftCategoryStrs({
      Food: String(nextBudgets.categories.Food),
      Travel: String(nextBudgets.categories.Travel),
      Rent: String(nextBudgets.categories.Rent),
      Shopping: String(nextBudgets.categories.Shopping),
      Bills: String(nextBudgets.categories.Bills),
      Other: String(nextBudgets.categories.Other),
    });
    await onSaveBudgets(nextBudgets);
    const validDate = isValidISODate(draftToday) ? draftToday : realToday;
    if (validDate !== settings.todayDate || draftCurrency !== settings.currency) {
      await onSaveSettings({ ...settings, todayDate: validDate, currency: draftCurrency });
    }
    setBudgetSavedMsg('Saved to your cloud database.');
    setTimeout(() => setBudgetSavedMsg(null), 2600);
  };

  const handleQuickTxSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(txAmount);
    if (!txAmount || !Number.isFinite(num) || num <= 0) {
      setTxError('Enter an amount greater than 0.');
      return;
    }
    if (!isValidISODate(txDate)) {
      setTxError('Enter a valid date (YYYY-MM-DD).');
      return;
    }
    setTxError(null);
    await onAddTransaction({
      type: txType,
      amount: Math.round(num * 100) / 100,
      category: txType === 'income' ? 'Income' : txCategory,
      date: txDate,
      note: txNote.trim() || (txType === 'income' ? 'Income' : txCategory),
      isRecurring: txType === 'expense' ? txRecurring : false,
    });
    setTxAmount('');
    setTxNote('');
    setTxRecurring(false);
  };

  const handleQuickSubSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) {
      setSubError('Enter a subscription name.');
      return;
    }
    const num = Number(subAmount);
    if (!subAmount || !Number.isFinite(num) || num <= 0) {
      setSubError('Enter an amount greater than 0.');
      return;
    }
    if (!isValidISODate(subNextDate)) {
      setSubError('Enter a valid renewal date.');
      return;
    }
    setSubError(null);
    await onAddSubscription({
      name: subName.trim(),
      amount: Math.round(num * 100) / 100,
      billingCycle: subCycle,
      category: subCategory,
      nextRenewalDate: subNextDate,
      status: subStatus,
      reminderDays: 7,
      note: '',
    });
    setSubName('');
    setSubAmount('');
  };

  const runCsvImport = async (csvContent: string) => {
    const result = importTransactionsFromCsv(csvContent, transactions);
    setImportSummary(result.summary);
    setShowErrors(result.summary.errors.length > 0);
    if (result.newTransactions.length > 0) {
      await onImportTransactions(result.newTransactions, result.summary);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runCsvImport(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const sortedRecentTx = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Intro Bar */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Enter your financial data
          </h2>
          <p className="text-sm text-[#5C6480] dark:text-[#9CA5C4] mt-1">
            Everything you save here is stored privately in your database and analyzed live on your Results page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={savingBusy}
            onClick={() => void onLoadDemo()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-xs font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            <Database className="w-3.5 h-3.5 text-[#3F4B8A] dark:text-[#96AEF8]" />
            Load Demo Data
          </button>
          <button
            type="button"
            onClick={onViewResults}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Analyze &amp; View Results
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Step 1: Monthly Budget & Settings */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
        <div className="bg-[#E8EFFC] dark:bg-[#232A46] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Step 1. Monthly Budget &amp; Preferences
          </h3>
          <span className="text-xs text-[#5C6480] dark:text-[#9CA5C4] tabular-nums">
            Category sum: {formatMoney(categorySum, draftCurrency)}
          </span>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Overall monthly budget ({sym})
              </span>
              <input
                type="number"
                min={0}
                step={500}
                placeholder="0"
                value={draftOverallStr}
                onChange={(e) => {
                  const next = normalizeNumericInput(e.target.value);
                  if (e.target.value !== next) e.target.value = next;
                  setDraftOverallStr(next);
                }}
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Currency
              </span>
              <select
                value={draftCurrency}
                onChange={(e) => setDraftCurrency(e.target.value as CurrencyCode)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
              >
                {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4] inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Reference date
              </span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="date"
                  value={draftToday}
                  onChange={(e) => setDraftToday(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
                />
                {draftToday !== realToday && (
                  <button
                    type="button"
                    onClick={() => setDraftToday(realToday)}
                    title="Reset to real today"
                    className="p-2 rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#5C6480] hover:bg-[#E8EFFC] dark:hover:bg-[#252C48]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </label>

            <div className="flex flex-col justify-end pb-1.5">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="text-xs font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
                  Carry-over unused budget
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={draftCarryOver}
                  onClick={() => setDraftCarryOver((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    draftCarryOver
                      ? 'bg-[#3F4B8A] dark:bg-[#96AEF8]'
                      : 'bg-[#CBD5E1] dark:bg-[#2A3150]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      draftCarryOver ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-[#EDF1FA] dark:border-[#232A44]">
            {EXPENSE_CATEGORIES.map((cat) => (
              <label key={cat} className="block">
                <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                  {cat} ({sym})
                </span>
                <input
                  type="number"
                  min={0}
                  step={250}
                  placeholder="0"
                  value={draftCategoryStrs[cat]}
                  onChange={(e) => {
                    const next = normalizeNumericInput(e.target.value);
                    if (e.target.value !== next) e.target.value = next;
                    setDraftCategoryStrs((prev) => ({
                      ...prev,
                      [cat]: next,
                    }));
                  }}
                  className="mt-1 w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 tabular-nums"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3 text-xs">
              {categorySum !== draftOverallNum && (
                <button
                  type="button"
                  onClick={() => setDraftOverallStr(String(categorySum))}
                  className="font-medium text-[#3F4B8A] dark:text-[#96AEF8] hover:underline"
                >
                  Set overall to sum ({formatMoney(categorySum, draftCurrency)})
                </button>
              )}
              {budgetSavedMsg && (
                <span className="inline-flex items-center gap-1 text-[#258068] dark:text-[#7CE0D3] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {budgetSavedMsg}
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={savingBusy}
              onClick={() => void handleSaveBudgetAndPrefs()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Save Budget Settings
            </button>
          </div>
        </div>
      </section>

      {/* Step 2: Add Income & Expenses */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
        <div className="bg-[#E2F8F3] dark:bg-[#1E3130] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Step 2. Add Income &amp; Expenses ({transactions.length} saved)
          </h3>
          <button
            type="button"
            onClick={onExportTransactions}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B1F3B] dark:text-[#7CE0D3] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <div className="p-5 space-y-5">
          <form onSubmit={(e) => void handleQuickTxSubmit(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-2">
              <span className="block text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4] mb-1">
                Type
              </span>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#E8EFFC] dark:bg-[#1E243D]">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    if (txCategory === 'Income') setTxCategory('Food');
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    txType === 'expense'
                      ? 'bg-white dark:bg-[#2A3356] text-[#1B1F3B] dark:text-[#EEF1F8] shadow-xs'
                      : 'text-[#5C6480] dark:text-[#9CA5C4]'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategory('Income');
                    setTxRecurring(false);
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    txType === 'income'
                      ? 'bg-white dark:bg-[#2A3356] text-[#258068] dark:text-[#7CE0D3] shadow-xs'
                      : 'text-[#5C6480] dark:text-[#9CA5C4]'
                  }`}
                >
                  Income
                </button>
              </div>
            </div>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Amount ({sym})
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={txAmount}
                onChange={(e) => {
                  const next = normalizeNumericInput(e.target.value);
                  if (e.target.value !== next) e.target.value = next;
                  setTxAmount(next);
                }}
                placeholder="0"
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 tabular-nums"
              />
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Category
              </span>
              <select
                disabled={txType === 'income'}
                value={txType === 'income' ? 'Income' : txCategory}
                onChange={(e) => setTxCategory(e.target.value as Category)}
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
              >
                {txType === 'income' ? (
                  <option value="Income">Income</option>
                ) : (
                  EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Date</span>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
              />
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Note</span>
              <input
                type="text"
                value={txNote}
                onChange={(e) => setTxNote(e.target.value)}
                placeholder="Groceries, salary..."
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
              />
            </label>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={savingBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#7CE0D3] dark:hover:bg-[#91E6DB] text-white dark:text-[#111424] text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Entry
              </button>
            </div>

            {txType === 'expense' && (
              <div className="sm:col-span-2 lg:col-span-12">
                <label className="inline-flex items-center gap-2 text-xs text-[#5C6480] dark:text-[#9CA5C4] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={txRecurring}
                    onChange={(e) => setTxRecurring(e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#3F4B8A] focus:ring-[#96AEF8]"
                  />
                  Mark as recurring fixed expense (e.g. rent or utility bill)
                </label>
              </div>
            )}
            {txError && (
              <p className="sm:col-span-2 lg:col-span-12 text-xs text-[#C24141] dark:text-[#F9A2A2]">
                {txError}
              </p>
            )}
          </form>

          {/* Compact Recent Saved Entries */}
          {sortedRecentTx.length > 0 && (
            <div className="overflow-x-auto table-scroll border-t border-[#EDF1FA] dark:border-[#232A44] pt-4">
              <table className="w-full text-xs min-w-[540px]">
                <thead>
                  <tr className="text-left text-[#5C6480] dark:text-[#9CA5C4] border-b border-[#EDF1FA] dark:border-[#232A44]">
                    <th className="pb-2 pr-3 font-medium">Date</th>
                    <th className="pb-2 pr-3 font-medium">Note</th>
                    <th className="pb-2 pr-3 font-medium">Category</th>
                    <th className="pb-2 pr-3 text-right font-medium">Amount</th>
                    <th className="pb-2 text-right font-medium w-20">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F3FA] dark:divide-[#232A44]">
                  {sortedRecentTx.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-2 pr-3 font-mono text-[#5C6480] dark:text-[#9CA5C4] whitespace-nowrap">
                        {formatDisplayDate(tx.date, true)}
                      </td>
                      <td className="py-2 pr-3 text-[#1B1F3B] dark:text-[#EEF1F8] truncate max-w-[240px]">
                        {tx.note}
                        {tx.isRecurring ? ' · Recurring' : ''}
                      </td>
                      <td className="py-2 pr-3 text-[#5C6480] dark:text-[#9CA5C4]">{tx.category}</td>
                      <td
                        className={`py-2 pr-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          tx.type === 'income'
                            ? 'text-[#258068] dark:text-[#7CE0D3]'
                            : 'text-[#1B1F3B] dark:text-[#EEF1F8]'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatMoney(tx.amount, settings.currency)}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit ${tx.note}`}
                          className="p-1.5 rounded text-[#5C6480] hover:bg-[#E8EFFC] dark:hover:bg-[#252C48]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx)}
                          aria-label={`Delete ${tx.note}`}
                          className="p-1.5 rounded text-[#5C6480] hover:text-[#C24141] hover:bg-[#FFF1F1] dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {transactions.length > 8 && (
                <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-2">
                  Showing 8 most recent entries. View &amp; search all {transactions.length} on the Results page.
                </p>
              )}
            </div>
          )}

          {/* CSV Bulk Import */}
          <div className="pt-4 border-t border-[#EDF1FA] dark:border-[#232A44] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
                  Or bulk import via CSV
                </h4>
                <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4]">
                  Include the required columns below in your header row. Exact duplicates are skipped and invalid rows are rejected.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'paisa-tracker-sample-transactions.csv',
                    getSampleTransactionsCsv(settings.todayDate)
                  )
                }
                className="text-xs font-semibold text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap"
              >
                Download sample CSV
              </button>
            </div>

            <div className="rounded-xl border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] overflow-hidden">
              <div className="px-3.5 py-2 border-b border-[#E2E8F4] dark:border-[#2A3150] bg-[#E8EFFC]/65 dark:bg-[#1E243D] flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1B1F3B] dark:text-[#EEF1F8]">
                  Important CSV columns
                </span>
                <span className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4]">
                  First 4 columns are required
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px sm:bg-[#E2E8F4]/70 dark:sm:bg-[#2A3150]/70 text-xs">
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">date</span>
                    <span className="text-[11px] font-semibold text-[#B43B3B] dark:text-[#F9A2A2]">Required</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    Format <span className="font-mono">YYYY-MM-DD</span> (e.g. {settings.todayDate})
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">type</span>
                    <span className="text-[11px] font-semibold text-[#B43B3B] dark:text-[#F9A2A2]">Required</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    Use <span className="font-mono">expense</span> or <span className="font-mono">income</span>
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">category</span>
                    <span className="text-[11px] font-semibold text-[#B43B3B] dark:text-[#F9A2A2]">Required</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    Food, Travel, Rent, Shopping, Bills, Other, or Income
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">amount</span>
                    <span className="text-[11px] font-semibold text-[#B43B3B] dark:text-[#F9A2A2]">Required</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    Positive number greater than <span className="font-mono">0</span>
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">note</span>
                    <span className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4]">Optional</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    Short description (e.g. Monthly stipend)
                  </p>
                </div>
                <div className="px-3.5 py-2.5 bg-[#F6F8FC] dark:bg-[#13172A]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">recurring</span>
                    <span className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4]">Optional</span>
                  </div>
                  <p className="text-[11px] text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                    <span className="font-mono">true</span> or <span className="font-mono">false</span> for fixed bills
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={savingBusy}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E8EFFC] dark:bg-[#252C48] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#D8E5FA] dark:hover:bg-[#313A60] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload CSV file
              </button>
              <button
                type="button"
                onClick={() => setPasteText(getSampleTransactionsCsv(settings.todayDate))}
                className="text-xs text-[#5C6480] dark:text-[#9CA5C4] hover:text-[#1B1F3B] dark:hover:text-[#EEF1F8] underline underline-offset-4"
              >
                Prefill sample rows
              </button>
            </div>

            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={3}
              placeholder="Or paste CSV rows here..."
              className="w-full p-2.5 text-xs font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
            />
            {pasteText.trim().length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingBusy}
                  onClick={() => void runCsvImport(pasteText)}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#1B1F3B] text-white hover:bg-[#2E3663] disabled:opacity-50"
                >
                  Import pasted CSV
                </button>
              </div>
            )}

            {importSummary && (
              <div className="rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] p-3.5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#258068] dark:text-[#7CE0D3]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {importSummary.imported} imported
                  </span>
                  <span className="text-[#5C6480] dark:text-[#9CA5C4]">
                    {importSummary.skipped} skipped (duplicates)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      importSummary.rejected > 0 ? 'text-[#C24141] dark:text-[#F9A2A2]' : 'text-[#5C6480]'
                    }`}
                  >
                    {importSummary.rejected > 0 && <AlertTriangle className="w-3.5 h-3.5" />}
                    {importSummary.rejected} rejected
                  </span>
                </div>
                {importSummary.errors.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowErrors((v) => !v)}
                      className="font-medium text-[#C24141] dark:text-[#F9A2A2] hover:underline"
                    >
                      {showErrors ? 'Hide' : 'Show'} errors ({importSummary.errors.length})
                    </button>
                    {showErrors && (
                      <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-[#9B2C2C] dark:text-[#F9A2A2]">
                        {importSummary.errors.map((err, i) => (
                          <li key={`${err.row}_${i}`}>
                            Row {err.row}: {err.reason}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Step 3: Recurring Subscriptions */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
        <div className="bg-[#FFF7D6] dark:bg-[#332E1C] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#1B1F3B] dark:text-[#EEF1F8]">
            Step 3. Recurring Subscriptions ({subscriptions.length} saved)
          </h3>
          <button
            type="button"
            onClick={onExportSubscriptions}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B1F3B] dark:text-[#FDE078] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <div className="p-5 space-y-5">
          <form onSubmit={(e) => void handleQuickSubSubmit(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
            <label className="lg:col-span-3 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Subscription name
              </span>
              <input
                type="text"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Netflix, Spotify, Cloud..."
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
              />
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Amount ({sym})
              </span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={subAmount}
                onChange={(e) => {
                  const next = normalizeNumericInput(e.target.value);
                  if (e.target.value !== next) e.target.value = next;
                  setSubAmount(next);
                }}
                placeholder="0"
                className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 tabular-nums"
              />
            </label>

            <label className="lg:col-span-1 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Cycle</span>
              <select
                value={subCycle}
                onChange={(e) => setSubCycle(e.target.value as BillingCycle)}
                className="mt-1 w-full px-2 py-2 text-xs rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8]"
              >
                <option value="Monthly">Monthly</option>
                <option value="Yearly">Yearly</option>
              </select>
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">Category</span>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value as ExpenseCategory)}
                className="mt-1 w-full px-2.5 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8]"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="lg:col-span-2 block">
              <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                Next renewal
              </span>
              <input
                type="date"
                value={subNextDate}
                onChange={(e) => setSubNextDate(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 text-xs font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8]"
              />
            </label>

            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={savingBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#FDE078] dark:hover:bg-[#FEE894] text-white dark:text-[#111424] text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Save Plan
              </button>
            </div>

            <div className="sm:col-span-2 lg:col-span-12 flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[#5C6480] dark:text-[#9CA5C4]">
                Status:
                <select
                  value={subStatus}
                  onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
                  className="bg-transparent font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]"
                >
                  <option value="Active">Active</option>
                  <option value="Paused">Paused</option>
                </select>
              </label>
              {subError && <span className="text-[#C24141] dark:text-[#F9A2A2]">{subError}</span>}
            </div>
          </form>

          {subscriptions.length > 0 && (
            <div className="overflow-x-auto table-scroll border-t border-[#EDF1FA] dark:border-[#232A44] pt-4">
              <table className="w-full text-xs min-w-[540px]">
                <thead>
                  <tr className="text-left text-[#5C6480] dark:text-[#9CA5C4] border-b border-[#EDF1FA] dark:border-[#232A44]">
                    <th className="pb-2 pr-3 font-medium">Name</th>
                    <th className="pb-2 pr-3 font-medium">Cycle</th>
                    <th className="pb-2 pr-3 font-medium">Next renewal</th>
                    <th className="pb-2 pr-3 font-medium">Status</th>
                    <th className="pb-2 pr-3 text-right font-medium">Amount</th>
                    <th className="pb-2 text-right font-medium w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F3FA] dark:divide-[#232A44]">
                  {subscriptions.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-2 pr-3 font-medium text-[#1B1F3B] dark:text-[#EEF1F8]">
                        {sub.name}
                      </td>
                      <td className="py-2 pr-3 text-[#5C6480] dark:text-[#9CA5C4]">
                        {sub.billingCycle}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[#5C6480] dark:text-[#9CA5C4]">
                        {formatDisplayDate(sub.nextRenewalDate, true)}
                      </td>
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          onClick={() => void onToggleSubStatus(sub)}
                          className={`font-semibold hover:underline ${
                            sub.status === 'Active'
                              ? 'text-[#258068] dark:text-[#7CE0D3]'
                              : 'text-[#5C6480] dark:text-[#9CA5C4]'
                          }`}
                        >
                          {sub.status}
                        </button>
                      </td>
                      <td className="py-2 pr-3 text-right font-mono font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] tabular-nums">
                        {formatMoney(sub.amount, settings.currency)}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEditSubscription(sub)}
                          aria-label={`Edit ${sub.name}`}
                          className="p-1.5 rounded text-[#5C6480] hover:bg-[#E8EFFC] dark:hover:bg-[#252C48]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSubscription(sub)}
                          aria-label={`Delete ${sub.name}`}
                          className="p-1.5 rounded text-[#5C6480] hover:text-[#C24141] hover:bg-[#FFF1F1] dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Action Footer */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <button
          type="button"
          onClick={onRequestClearAll}
          className="self-start inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#F9C6C6] dark:border-red-900/60 text-[#B43B3B] dark:text-[#F9A2A2] hover:bg-[#FFF1F1] dark:hover:bg-red-950/30 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear all my saved data
        </button>

        <button
          type="button"
          onClick={onViewResults}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] text-sm font-semibold transition-colors"
        >
          Analyze My Budget &amp; See Results
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}

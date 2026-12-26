import { ChangeEvent, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  CsvImportSummary,
  CURRENCY_META,
  CurrencyCode,
  Transaction,
} from '../types';
import { getRealTodayISO, isValidISODate } from '../lib/dateUtils';
import {
  downloadTextFile,
  getSampleTransactionsCsv,
  importTransactionsFromCsv,
} from '../lib/csv';

interface SettingsViewProps {
  settings: AppSettings;
  transactions: Transaction[];
  subscriptionCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onImportTransactions: (newTxs: Transaction[], summary: CsvImportSummary) => void;
  onExportTransactions: () => void;
  onExportSubscriptions: () => void;
  onLoadDemo: () => void;
  onRequestClearAll: () => void;
}

export function SettingsView({
  settings,
  transactions,
  subscriptionCount,
  onUpdateSettings,
  onImportTransactions,
  onExportTransactions,
  onExportSubscriptions,
  onLoadDemo,
  onRequestClearAll,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pasteText, setPasteText] = useState('');
  const [importSummary, setImportSummary] = useState<CsvImportSummary | null>(null);
  const [showErrors, setShowErrors] = useState(true);

  const realToday = getRealTodayISO();
  const isCustomDate = settings.todayDate !== realToday;

  const runImport = (csvContent: string) => {
    const result = importTransactionsFromCsv(csvContent, transactions);
    setImportSummary(result.summary);
    setShowErrors(result.summary.errors.length > 0);
    if (result.newTransactions.length > 0) {
      onImportTransactions(result.newTransactions, result.summary);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        runImport(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleDownloadSample = () => {
    downloadTextFile(
      'forewarn-sample-transactions.csv',
      getSampleTransactionsCsv(settings.todayDate)
    );
  };

  const handleDateChange = (val: string) => {
    if (isValidISODate(val)) {
      onUpdateSettings({ ...settings, todayDate: val });
    }
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Testing Clock & Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Simulated Today's Date */}
        <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#3F4B8A] dark:text-[#96AEF8]" />
                Reference date (Today&apos;s date)
              </h2>
              {isCustomDate && (
                <span className="text-xs font-medium text-[#9C780B] dark:text-[#FDE078]">
                  Simulated
                </span>
              )}
            </div>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1.5 leading-relaxed">
              Override today&apos;s date to test upcoming renewal warnings, Safe-to-Spend daily amounts, and the Month-End Forecast formula at different points in the month.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={settings.todayDate}
              onChange={(e) => handleDateChange(e.target.value)}
              aria-label="Simulated today date"
              className="px-3 py-2 text-sm font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
            {isCustomDate && (
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, todayDate: realToday })}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset to real today
              </button>
            )}
          </div>
        </section>

        {/* Currency & Theme */}
        <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Display preferences
              </h2>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1">
                Changes save automatically to this browser and survive page reloads.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                  Currency
                </span>
                <select
                  value={settings.currency}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, currency: e.target.value as CurrencyCode })
                  }
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45"
                >
                  {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_META[code].label}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <span className="block text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4]">
                  Appearance
                </span>
                <div className="mt-1 grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#E8EFFC] dark:bg-[#1E243D]">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      settings.theme === 'light'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-[#5C6480] dark:text-[#9CA5C4]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      settings.theme === 'dark'
                        ? 'bg-[#121821] text-slate-100 shadow-xs'
                        : 'text-[#5C6480] dark:text-[#9CA5C4]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Dark
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: CSV Export & Import */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E2E8F4] dark:border-[#2A3150]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#3F4B8A] dark:text-[#96AEF8]" />
              CSV export
            </h2>
            <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1">
              One-click spreadsheet backup of your transactions ({transactions.length}) and subscriptions ({subscriptionCount}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportTransactions}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Transactions
            </button>
            <button
              type="button"
              onClick={onExportSubscriptions}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export Subscriptions
            </button>
          </div>
        </div>

        {/* CSV Import */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#1B1F3B] dark:text-[#EEF1F8]">
                Import transactions from CSV
              </h3>
              <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-0.5">
                Columns: <span className="font-mono">date, type, category, amount, note</span> (YYYY-MM-DD, expense or income, amount &gt; 0). Exact duplicates are skipped and invalid rows are rejected.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="self-start sm:self-center text-xs font-medium text-[#3F4B8A] dark:text-[#96AEF8] hover:underline whitespace-nowrap shrink-0"
            >
              Download sample CSV
            </button>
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
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] font-semibold transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose CSV file
            </button>
            <button
              type="button"
              onClick={() => setPasteText(getSampleTransactionsCsv(settings.todayDate))}
              className="text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4] hover:text-slate-900 dark:hover:text-slate-100 underline underline-offset-4 whitespace-nowrap"
            >
              Prefill sample rows to test
            </button>
          </div>

          <div className="space-y-2">
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={4}
              placeholder="Or paste CSV rows here (date,type,category,amount,note)..."
              aria-label="Paste CSV content"
              className="w-full p-3 text-xs font-mono rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#F6F8FC] dark:bg-[#13172A] text-[#1B1F3B] dark:text-[#EEF1F8] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#96AEF8]/45 focus:border-[#3F4B8A]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={pasteText.trim().length === 0}
                onClick={() => runImport(pasteText)}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1B1F3B] text-white hover:bg-[#2E3663] disabled:opacity-40 disabled:cursor-not-allowed dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap"
              >
                Import pasted CSV
              </button>
            </div>
          </div>

          {/* Import Result Summary */}
          {importSummary && (
            <div className="rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] bg-[#E8EFFC] dark:bg-[#232A46] p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  <CheckCircle2 className="w-4 h-4" />
                  {importSummary.imported} imported
                </span>
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  {importSummary.skipped} skipped (exact duplicates)
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-medium tabular-nums ${
                    importSummary.rejected > 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-[#5C6480] dark:text-[#9CA5C4]'
                  }`}
                >
                  {importSummary.rejected > 0 && <AlertTriangle className="w-3.5 h-3.5" />}
                  {importSummary.rejected} rejected
                </span>
                <span className="text-slate-400 tabular-nums">
                  · {importSummary.totalRows} total data rows
                </span>
              </div>

              {importSummary.errors.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowErrors((v) => !v)}
                    className="text-xs font-medium text-red-700 dark:text-red-400 hover:underline"
                  >
                    {showErrors ? 'Hide' : 'Show'} rejected row details ({importSummary.errors.length})
                  </button>
                  {showErrors && (
                    <ul className="mt-2 space-y-1 text-xs font-mono text-red-800 dark:text-red-300 max-h-40 overflow-y-auto">
                      {importSummary.errors.map((err, idx) => (
                        <li key={`${err.row}_${idx}`}>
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
      </section>

      {/* Row 3: Demo Data & Reset */}
      <section className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-[#1B1F3B] dark:text-[#EEF1F8] flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-500" />
            Demo data &amp; reset
          </h2>
          <p className="text-xs text-[#5C6480] dark:text-[#9CA5C4] mt-1 max-w-xl">
            Load a fresh 3-month sample dataset anchored to your selected reference date ({settings.todayDate}), or wipe all stored records to start clean.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onLoadDemo}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-[#1B1F3B] dark:text-[#EEF1F8] hover:bg-[#E8EFFC]/60 dark:hover:bg-[#252C48] transition-colors whitespace-nowrap"
          >
            Load Demo Data
          </button>
          <button
            type="button"
            onClick={onRequestClearAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear all data
          </button>
        </div>
      </section>
    </div>
  );
}

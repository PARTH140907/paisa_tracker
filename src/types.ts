export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Rent',
  'Shopping',
  'Bills',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type Category = ExpenseCategory | 'Income';
export type TransactionType = 'expense' | 'income';
export type BillingCycle = 'Monthly' | 'Yearly';
export type SubscriptionStatus = 'Active' | 'Paused';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemeMode = 'light' | 'dark';
export type NavTab = 'overview' | 'transactions' | 'subscriptions' | 'budgets' | 'settings';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  category: Category;
  amount: number;
  note: string;
  isRecurring?: boolean;
  subscriptionId?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: ExpenseCategory;
  nextRenewalDate: string; // YYYY-MM-DD
  status: SubscriptionStatus;
  reminderDays: number;
  note?: string;
}

export interface BudgetSettings {
  overallMonthly: number;
  categories: Record<ExpenseCategory, number>;
  carryOverEnabled: boolean;
}

export interface AppSettings {
  todayDate: string; // YYYY-MM-DD (configurable for testing renewals & forecasts)
  currency: CurrencyCode;
  theme: ThemeMode;
  defaultReminderDays: number;
}

export interface AppState {
  initialized: boolean;
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgets: BudgetSettings;
  settings: AppSettings;
}

export interface CsvImportSummary {
  totalRows: number;
  imported: number;
  skipped: number;
  rejected: number;
  errors: Array<{ row: number; reason: string; raw: string }>;
}

export const CATEGORY_COLORS: Record<Category, string> = {
  Food: '#96AEF8',      // Soft periwinkle
  Travel: '#7CE0D3',    // Mint aqua
  Rent: '#3F4B8A',      // Deep indigo
  Shopping: '#FDE078',  // Butter yellow
  Bills: '#87D9FA',     // Sky blue
  Other: '#F9A2A2',     // Soft blush coral
  Income: '#3B9E7B',    // Balanced emerald
};

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; locale: string; label: string }
> = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'USD ($)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'EUR (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
};

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; decimals?: number }
): string {
  const { locale } = CURRENCY_META[currency];
  const safeVal = Number.isFinite(amount) ? amount : 0;
  const absVal = Math.abs(safeVal);
  const sign = safeVal < 0 ? '-' : '';

  if (options?.compact) {
    if (currency === 'INR') {
      if (absVal >= 100000) return `${sign}₹${(absVal / 100000).toFixed(1)}L`;
      if (absVal >= 1000) return `${sign}₹${(absVal / 1000).toFixed(absVal >= 10000 ? 0 : 1)}k`;
    } else {
      const sym = CURRENCY_META[currency].symbol;
      if (absVal >= 1000000) return `${sign}${sym}${(absVal / 1000000).toFixed(1)}M`;
      if (absVal >= 1000) return `${sign}${sym}${(absVal / 1000).toFixed(absVal >= 10000 ? 0 : 1)}k`;
    }
  }

  const maxDecimals = options?.decimals ?? (Math.abs(safeVal % 1) > 0.004 ? 2 : 0);
  const formatted = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: options?.decimals ?? 0,
    maximumFractionDigits: maxDecimals,
  }).format(absVal);

  return `${sign}${formatted}`;
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Strips leading zeros before digits (e.g. "050000" -> "50000", "00.5" -> "0.5")
 * while keeping empty strings ("") and decimal prefixes ("0.") intact.
 */
export function normalizeNumericInput(raw: string): string {
  return raw.replace(/^0+(?=\d)/, '');
}


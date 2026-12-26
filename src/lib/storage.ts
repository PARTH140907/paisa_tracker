import { AppState } from '../types';
import { getRealTodayISO, isValidISODate } from './dateUtils';
import { DEFAULT_BUDGETS, generateDemoData } from './demoData';

const STORAGE_KEY = 'forewarn_tracker_state_v1';

export function getInitialState(): AppState {
  const realToday = getRealTodayISO();
  const demo = generateDemoData(realToday);
  return {
    initialized: true,
    transactions: demo.transactions,
    subscriptions: demo.subscriptions,
    budgets: demo.budgets,
    settings: {
      todayDate: realToday,
      currency: 'INR',
      theme: 'light',
      defaultReminderDays: 7,
    },
  };
}

export function getEmptyState(currentSettings?: AppState['settings']): AppState {
  const realToday = getRealTodayISO();
  return {
    initialized: true,
    transactions: [],
    subscriptions: [],
    budgets: {
      overallMonthly: DEFAULT_BUDGETS.overallMonthly,
      categories: { ...DEFAULT_BUDGETS.categories },
      carryOverEnabled: true,
    },
    settings: currentSettings ?? {
      todayDate: realToday,
      currency: 'INR',
      theme: 'light',
      defaultReminderDays: 7,
    },
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getInitialState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const realToday = getRealTodayISO();

    const safeToday =
      parsed.settings?.todayDate && isValidISODate(parsed.settings.todayDate)
        ? parsed.settings.todayDate
        : realToday;

    return {
      initialized: true,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
      budgets: {
        overallMonthly:
          typeof parsed.budgets?.overallMonthly === 'number'
            ? parsed.budgets.overallMonthly
            : DEFAULT_BUDGETS.overallMonthly,
        categories: {
          ...DEFAULT_BUDGETS.categories,
          ...(parsed.budgets?.categories ?? {}),
        },
        carryOverEnabled:
          typeof parsed.budgets?.carryOverEnabled === 'boolean'
            ? parsed.budgets.carryOverEnabled
            : true,
      },
      settings: {
        todayDate: safeToday,
        currency:
          parsed.settings?.currency &&
          ['INR', 'USD', 'EUR', 'GBP'].includes(parsed.settings.currency)
            ? parsed.settings.currency
            : 'INR',
        theme: parsed.settings?.theme === 'dark' ? 'dark' : 'light',
        defaultReminderDays:
          typeof parsed.settings?.defaultReminderDays === 'number' &&
          parsed.settings.defaultReminderDays > 0
            ? parsed.settings.defaultReminderDays
            : 7,
      },
    };
  } catch {
    return getInitialState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

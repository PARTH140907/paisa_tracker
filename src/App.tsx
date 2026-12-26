/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { BarChart3, LogOut, Moon, Plus, Sun, Wallet } from 'lucide-react';
import {
  AppSettings,
  BudgetSettings,
  CsvImportSummary,
  Subscription,
  ThemeMode,
  Transaction,
} from './types';
import {
  advanceRenewalDate,
  formatDisplayDate,
  getMonthKey,
  getRealTodayISO,
} from './lib/dateUtils';
import { computeDashboardSummary } from './lib/finance';
import { DEFAULT_BUDGETS } from './lib/demoData';
import {
  downloadTextFile,
  exportSubscriptionsCsv,
  exportTransactionsCsv,
} from './lib/csv';
import { auth, testConnection } from './lib/firebase';
import {
  addSubscriptionDoc,
  addTransactionDoc,
  batchAddTransactions,
  clearAllUserDataFromFirestore,
  deleteSubscriptionDoc,
  deleteTransactionDoc,
  ensureUserProfile,
  markSubscriptionPaidAtomic,
  saveUserBudgets,
  saveUserSettings,
  seedDemoDataToFirestore,
  subscribeUserSubscriptions,
  subscribeUserTransactions,
  toggleSubscriptionStatusDoc,
  updateSubscriptionDoc,
  updateTransactionDoc,
} from './lib/firestoreService';
import { LoginPage } from './pages/LoginPage';
import { DataEntryPage } from './pages/DataEntryPage';
import { ResultsPage } from './pages/ResultsPage';
import { TransactionModal } from './components/TransactionModal';
import { SubscriptionModal } from './components/SubscriptionModal';
import { ConfirmModal } from './components/ConfirmModal';

type AppPage = 'data' | 'results';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [activePage, setActivePage] = useState<AppPage>('data');
  const didAutoRouteRef = useRef(false);

  // User data hydrated from Firestore
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [budgets, setBudgets] = useState<BudgetSettings>(DEFAULT_BUDGETS);
  const [settings, setSettings] = useState<AppSettings>(() => ({
    todayDate: getRealTodayISO(),
    currency: 'INR',
    theme: 'light',
    defaultReminderDays: 7,
  }));
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getMonthKey(getRealTodayISO())
  );
  const [savingBusy, setSavingBusy] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);

  // Modals
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testConnection();
  }, []);

  // Theme class toggle (Tailwind v4 @custom-variant dark)
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfileReady(false);
        setTransactions([]);
        setSubscriptions([]);
        didAutoRouteRef.current = false;
      }
    });
    return unsub;
  }, []);

  // Load user profile first (ensures Master Gate parent doc exists before subcollection listeners/writes)
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setFatalError(null);
    setProfileReady(false);

    ensureUserProfile(user)
      .then((profile) => {
        if (cancelled) return;
        setBudgets(profile.budgets);
        setSettings(profile.settings);
        setSelectedMonthKey(getMonthKey(profile.settings.todayDate));
        setProfileReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setFatalError(err instanceof Error ? err.message : 'Unable to load your profile.');
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Subscribe to user's private transactions & subscriptions
  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;
    let txLoaded = false;

    const unsubTx = subscribeUserTransactions(
      uid,
      (txList) => {
        setTransactions(txList);
        if (!didAutoRouteRef.current) {
          txLoaded = true;
          didAutoRouteRef.current = true;
          setActivePage(txList.length > 0 ? 'results' : 'data');
        }
      },
      (err) => setFatalError(err.message)
    );

    const unsubSub = subscribeUserSubscriptions(
      uid,
      (subList) => {
        setSubscriptions(subList);
        if (!txLoaded && !didAutoRouteRef.current && subList.length > 0) {
          didAutoRouteRef.current = true;
          setActivePage('results');
        }
      },
      (err) => setFatalError(err.message)
    );

    return () => {
      unsubTx();
      unsubSub();
    };
  }, [authReady, uid, profileReady]);

  const summary = useMemo(
    () =>
      computeDashboardSummary({
        transactions,
        subscriptions,
        budgets,
        selectedMonthKey,
        todayDate: settings.todayDate,
        currency: settings.currency,
        defaultReminderDays: settings.defaultReminderDays,
      }),
    [transactions, subscriptions, budgets, selectedMonthKey, settings]
  );

  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
    [transactions]
  );

  const hasAnyData = transactions.length > 0 || subscriptions.length > 0;
  const subAlertCount = summary.overdueRenewals.length + summary.upcomingRenewals.length;

  // Toggle theme (persist when logged in)
  const handleToggleTheme = async () => {
    const nextTheme: ThemeMode = settings.theme === 'light' ? 'dark' : 'light';
    const nextSettings: AppSettings = { ...settings, theme: nextTheme };
    setSettings(nextSettings);
    if (uid) {
      try {
        await saveUserSettings(uid, nextSettings);
      } catch {
        // Keep local toggle visual even if network hiccups
      }
    }
  };

  // Firestore handlers
  const handleSaveBudgets = async (next: BudgetSettings) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      await saveUserBudgets(uid, next);
      setBudgets(next);
      showToast('Budget saved — carry-over recalculated.');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save budgets.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleSaveSettings = async (next: AppSettings) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      const monthChanged = getMonthKey(next.todayDate) !== getMonthKey(settings.todayDate);
      await saveUserSettings(uid, next);
      setSettings(next);
      if (monthChanged) setSelectedMonthKey(getMonthKey(next.todayDate));
      showToast('Settings saved.');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleAddTransaction = async (data: Omit<Transaction, 'id'>) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      await addTransactionDoc(uid, data);
      setSelectedMonthKey(getMonthKey(data.date));
      showToast('Transaction saved to database.');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleSaveTransactionModal = async (data: Omit<Transaction, 'id'>, existingId?: string) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      if (existingId) {
        await updateTransactionDoc(uid, existingId, data);
        showToast('Transaction updated — balances recalculated.');
      } else {
        await addTransactionDoc(uid, data);
        setSelectedMonthKey(getMonthKey(data.date));
        showToast('Transaction saved.');
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleRequestDeleteTx = (tx: Transaction) => {
    if (!uid) return;
    setConfirmState({
      title: 'Delete transaction?',
      description: `Remove "${tx.note}" (${tx.date}). Later months will recalculate automatically.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        setSavingBusy(true);
        try {
          await deleteTransactionDoc(uid, tx.id);
          showToast('Transaction deleted.');
        } catch (err) {
          setFatalError(err instanceof Error ? err.message : 'Failed to delete transaction.');
        } finally {
          setSavingBusy(false);
        }
      },
    });
  };

  const handleAddSubscription = async (data: Omit<Subscription, 'id'>) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      await addSubscriptionDoc(uid, data);
      showToast('Subscription saved.');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save subscription.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleSaveSubscriptionModal = async (data: Omit<Subscription, 'id'>, existingId?: string) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      if (existingId) {
        await updateSubscriptionDoc(uid, existingId, data);
        showToast('Subscription updated.');
      } else {
        await addSubscriptionDoc(uid, data);
        showToast('Subscription added.');
      }
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to save subscription.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleRequestDeleteSub = (sub: Subscription) => {
    if (!uid) return;
    setConfirmState({
      title: 'Delete subscription?',
      description: `Stop tracking "${sub.name}". Past logged transactions stay in your ledger.`,
      confirmLabel: 'Delete',
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        setSavingBusy(true);
        try {
          await deleteSubscriptionDoc(uid, sub.id);
          showToast('Subscription removed.');
        } catch (err) {
          setFatalError(err instanceof Error ? err.message : 'Failed to delete subscription.');
        } finally {
          setSavingBusy(false);
        }
      },
    });
  };

  const handleToggleSubStatus = async (sub: Subscription) => {
    if (!uid) return;
    const nextStatus = sub.status === 'Active' ? 'Paused' : 'Active';
    try {
      await toggleSubscriptionStatusDoc(uid, sub.id, nextStatus);
      showToast(`${sub.name} ${nextStatus === 'Paused' ? 'paused' : 'resumed'}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to update subscription status.');
    }
  };

  const handleMarkSubPaid = async (sub: Subscription) => {
    if (!uid) return;
    const nextDate = advanceRenewalDate(sub.nextRenewalDate, sub.billingCycle);
    const txData: Omit<Transaction, 'id'> = {
      date: sub.nextRenewalDate <= settings.todayDate ? sub.nextRenewalDate : settings.todayDate,
      type: 'expense',
      category: sub.category,
      amount: sub.amount,
      note: `${sub.name} (${sub.billingCycle.toLowerCase()} renewal)`,
      isRecurring: true,
      subscriptionId: sub.id,
    };
    setSavingBusy(true);
    try {
      await markSubscriptionPaidAtomic(uid, sub, txData, nextDate);
      showToast(`Logged ${sub.name} & moved renewal to ${formatDisplayDate(nextDate)}.`);
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to log renewal payment.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleImportTransactions = async (newTxs: Transaction[], importSummary: CsvImportSummary) => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      await batchAddTransactions(uid, newTxs);
      showToast(
        `Imported ${importSummary.imported} · Skipped ${importSummary.skipped} · Rejected ${importSummary.rejected}`
      );
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to import CSV rows.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleExportTransactions = () => {
    downloadTextFile(
      `paisa-tracker-transactions-${selectedMonthKey}.csv`,
      exportTransactionsCsv(transactions)
    );
    showToast('Transactions exported to CSV.');
  };

  const handleExportSubscriptions = () => {
    downloadTextFile(
      `paisa-tracker-subscriptions-${selectedMonthKey}.csv`,
      exportSubscriptionsCsv(subscriptions)
    );
    showToast('Subscriptions exported to CSV.');
  };

  const handleLoadDemo = async () => {
    if (!uid) return;
    setSavingBusy(true);
    try {
      await seedDemoDataToFirestore(
        uid,
        settings.todayDate,
        new Set(subscriptions.map((s) => s.id))
      );
      const profile = await ensureUserProfile(user!);
      setBudgets(profile.budgets);
      showToast('Demo data saved to your account.');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : 'Failed to load demo data.');
    } finally {
      setSavingBusy(false);
    }
  };

  const handleRequestClearAll = () => {
    if (!uid) return;
    setConfirmState({
      title: 'Clear all saved data?',
      description:
        'This deletes all of your transactions and subscriptions from the database. Your login stays active.',
      confirmLabel: 'Clear everything',
      destructive: true,
      onConfirm: async () => {
        setConfirmState(null);
        setSavingBusy(true);
        try {
          await clearAllUserDataFromFirestore(uid, transactions, subscriptions);
          showToast('All your records have been cleared.');
        } catch (err) {
          setFatalError(err instanceof Error ? err.message : 'Failed to clear data.');
        } finally {
          setSavingBusy(false);
        }
      },
    });
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#111424] text-[#5C6480] dark:text-[#9CA5C4] text-sm">
        Loading workspace...
      </div>
    );
  }

  // Page 1: Login
  if (!user) {
    return <LoginPage theme={settings.theme} onToggleTheme={() => void handleToggleTheme()} />;
  }

  // Error banner fallback
  if (fatalError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F8FC] dark:bg-[#111424] p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl overflow-hidden">
          <div className="bg-[#FFF1F1] dark:bg-red-950/40 px-5 py-3">
            <h1 className="text-sm font-bold text-[#7F1D1D] dark:text-[#F9A2A2]">
              Database connection error
            </h1>
          </div>
          <div className="p-5 space-y-4">
            <p className="text-xs font-mono text-[#5C6480] dark:text-[#9CA5C4] break-words">
              {fatalError}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B1F3B] text-white"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#E2E8F4] text-[#1B1F3B]"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated 2-Page Workspace: Page 2 (Enter Data) & Page 3 (Results)
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FC] dark:bg-[#111424] text-[#1B1F3B] dark:text-[#EEF1F8]">
      {/* Clean Single-Row Top Bar (3-Zone Contract) */}
      <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#171B30]/95 backdrop-blur-sm border-b border-[#E2E8F4] dark:border-[#2A3150]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setActivePage('results')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#96AEF8] rounded-lg"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#1B1F3B] dark:bg-[#96AEF8] text-white dark:text-[#111424] shrink-0">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M2.5 11.5L6.2 7.8L9.2 10.4L13.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="13.5" cy="4.5" r="1.6" fill="#FDE078" />
              </svg>
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-[#1B1F3B] dark:text-[#EEF1F8]">
              Paisa Tracker
            </span>
          </button>

          {/* Primary Page Navigation (Step 2 & Step 3) */}
          <nav aria-label="Workspace pages" className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePage('data')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'data'
                  ? 'bg-[#E8EFFC] text-[#1B1F3B] dark:bg-[#272F50] dark:text-[#EEF1F8]'
                  : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-[#1B1F3B] dark:hover:text-[#EEF1F8] hover:bg-[#F3F6FC] dark:hover:bg-[#222844]'
              }`}
            >
              <Wallet className="w-4 h-4 shrink-0" />
              Enter Data
            </button>

            <button
              type="button"
              onClick={() => setActivePage('results')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activePage === 'results'
                  ? 'bg-[#E8EFFC] text-[#1B1F3B] dark:bg-[#272F50] dark:text-[#EEF1F8]'
                  : 'text-[#5C6480] dark:text-[#9CA5C4] hover:text-[#1B1F3B] dark:hover:text-[#EEF1F8] hover:bg-[#F3F6FC] dark:hover:bg-[#222844]'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              Results &amp; Analysis
              {subAlertCount > 0 && (
                <span className="font-mono text-xs text-[#9C780B] dark:text-[#FDE078] tabular-nums">
                  {subAlertCount}
                </span>
              )}
            </button>
          </nav>

          {/* User Controls + Primary Quick Add */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleTheme()}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg text-[#5C6480] dark:text-[#9CA5C4] hover:bg-[#E8EFFC] dark:hover:bg-[#252C48] transition-colors"
            >
              {settings.theme === 'light' ? (
                <Moon className="w-4 h-4 text-[#3F4B8A]" />
              ) : (
                <Sun className="w-4 h-4 text-[#FDE078]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1B1F3B] hover:bg-[#2E3663] dark:bg-[#96AEF8] dark:hover:bg-[#AABFF9] text-white dark:text-[#111424] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Quick add
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              title={`Sign out (${user.email ?? user.displayName ?? 'account'})`}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#E2E8F4] dark:border-[#2A3150] text-xs font-medium text-[#5C6480] dark:text-[#9CA5C4] hover:text-[#1B1F3B] dark:hover:text-[#EEF1F8] hover:bg-[#F3F6FC] dark:hover:bg-[#222844] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:pb-12">
        {!profileReady ? (
          <div className="bg-white dark:bg-[#171B30] border border-[#E2E8F4] dark:border-[#2A3150] rounded-2xl p-10 text-center text-sm text-[#5C6480] dark:text-[#9CA5C4]">
            Syncing your saved budget and entries...
          </div>
        ) : activePage === 'data' ? (
          <DataEntryPage
            budgets={budgets}
            settings={settings}
            transactions={transactions}
            subscriptions={subscriptions}
            savingBusy={savingBusy}
            onSaveBudgets={handleSaveBudgets}
            onSaveSettings={handleSaveSettings}
            onAddTransaction={handleAddTransaction}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalOpen(true);
            }}
            onDeleteTransaction={handleRequestDeleteTx}
            onAddSubscription={handleAddSubscription}
            onEditSubscription={(sub) => {
              setEditingSub(sub);
              setSubModalOpen(true);
            }}
            onDeleteSubscription={handleRequestDeleteSub}
            onToggleSubStatus={handleToggleSubStatus}
            onImportTransactions={handleImportTransactions}
            onExportTransactions={handleExportTransactions}
            onExportSubscriptions={handleExportSubscriptions}
            onLoadDemo={handleLoadDemo}
            onRequestClearAll={handleRequestClearAll}
            onViewResults={() => setActivePage('results')}
          />
        ) : (
          <ResultsPage
            summary={summary}
            transactions={transactions}
            recentTransactions={recentTransactions}
            budgets={budgets}
            todayDate={settings.todayDate}
            selectedMonthKey={selectedMonthKey}
            currency={settings.currency}
            theme={settings.theme}
            hasAnyData={hasAnyData}
            onChangeMonth={setSelectedMonthKey}
            onGoToDataEntry={() => setActivePage('data')}
            onUpdateBudgets={(next) => void handleSaveBudgets(next)}
            onAddTransaction={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
            onEditTransaction={(tx) => {
              setEditingTx(tx);
              setTxModalOpen(true);
            }}
            onDeleteTransaction={handleRequestDeleteTx}
            onAddSubscription={() => {
              setEditingSub(null);
              setSubModalOpen(true);
            }}
            onEditSubscription={(sub) => {
              setEditingSub(sub);
              setSubModalOpen(true);
            }}
            onDeleteSubscription={handleRequestDeleteSub}
            onToggleSubStatus={(sub) => void handleToggleSubStatus(sub)}
            onMarkSubPaid={(sub) => void handleMarkSubPaid(sub)}
            onExportTransactions={handleExportTransactions}
            onExportSubscriptions={handleExportSubscriptions}
            onLoadDemo={() => void handleLoadDemo()}
          />
        )}
      </main>

      {/* Mobile Bottom Page Switcher (<= 60px) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[60px] bg-white/95 dark:bg-[#171B30]/95 backdrop-blur-sm border-t border-[#E2E8F4] dark:border-[#2A3150] grid grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setActivePage('data')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            activePage === 'data' ? 'text-[#1B1F3B] dark:text-[#96AEF8]' : 'text-[#6A7290]'
          }`}
        >
          <Wallet className="w-[18px] h-[18px]" />
          Enter Data
        </button>
        <button
          type="button"
          onClick={() => setActivePage('results')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            activePage === 'results' ? 'text-[#1B1F3B] dark:text-[#96AEF8]' : 'text-[#6A7290]'
          }`}
        >
          <BarChart3 className="w-[18px] h-[18px]" />
          Results
          {subAlertCount > 0 && (
            <span className="absolute top-1.5 right-[calc(50%-20px)] font-mono text-[10px] font-bold text-[#9C780B] dark:text-[#FDE078]">
              {subAlertCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditingTx(null);
            setTxModalOpen(true);
          }}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-[#3F4B8A] dark:text-[#7CE0D3]"
        >
          <Plus className="w-[18px] h-[18px]" />
          Add
        </button>
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        initialTransaction={editingTx}
        defaultDate={settings.todayDate}
        currency={settings.currency}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSave={(data, id) => void handleSaveTransactionModal(data, id)}
      />

      <SubscriptionModal
        open={subModalOpen}
        initialSubscription={editingSub}
        defaultDate={settings.todayDate}
        currency={settings.currency}
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
        }}
        onSave={(data, id) => void handleSaveSubscriptionModal(data, id)}
      />

      <ConfirmModal
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        destructive={confirmState?.destructive}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState) void confirmState.onConfirm();
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#1B1F3B] dark:bg-[#96AEF8] text-white dark:text-[#111424] text-xs font-semibold shadow-lg whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

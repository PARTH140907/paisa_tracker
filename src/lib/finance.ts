import {
  BudgetSettings,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  formatMoney,
  Subscription,
  Transaction,
} from '../types';
import {
  diffDays,
  formatMonthLabel,
  getDaysInMonth,
  getMonthKey,
  listMonthsBetween,
  parseISODate,
  parseMonthKey,
  shiftMonth,
} from './dateUtils';

export type BudgetStatus = 'ok' | 'warning' | 'exceeded' | 'unbudgeted';

export interface CategoryBudgetMetric {
  category: ExpenseCategory;
  baseBudget: number;
  carryOverIn: number;
  effectiveBudget: number;
  spent: number;
  remaining: number;
  carryOverOut: number;
  percentUsed: number;
  status: BudgetStatus;
}

export interface MonthlyLedgerRow {
  monthKey: string;
  label: string;
  income: number;
  spent: number;
  nonRecurringSpent: number;
  recurringSpent: number;
  net: number;
  baseBudget: number;
  carryOverIn: number;
  effectiveBudget: number;
  carryOverOut: number;
}

export interface SubscriptionAlertItem {
  subscription: Subscription;
  daysUntil: number;
  monthlyEquivalent: number;
  isOverdue: boolean;
  isDueSoon: boolean;
}

export interface ForecastBreakdown {
  mode: 'live' | 'closed' | 'future';
  dayOfMonth: number;
  daysInMonth: number;
  nonRecurringSoFar: number;
  projectedNonRecurring: number;
  recurringTransactionsMonth: number;
  unloggedActiveSubscriptions: number;
  activeSubscriptionsNormalized: number;
  totalRecurringForMonth: number;
  projectedTotal: number;
  effectiveBudget: number;
  projectedVariance: number; // positive = over budget, negative = under budget
}

export interface SmartInsight {
  id: string;
  severity: 'info' | 'warning' | 'danger' | 'positive';
  title: string;
  detail: string;
}

export interface MonthlySummary {
  monthKey: string;
  earliestMonthKey: string;
  income: number;
  spent: number;
  net: number;
  savingsRate: number | null;
  baseBudget: number;
  carryOverIn: number;
  effectiveBudget: number;
  remainingBudget: number;
  carryOverOut: number;
  percentUsed: number;
  overallStatus: BudgetStatus;
  daysLeftInMonth: number;
  safeToSpendDaily: number;
  categoryMetrics: CategoryBudgetMetric[];
  forecast: ForecastBreakdown;
  ledger: MonthlyLedgerRow[];
  monthlySubscriptionBurn: number;
  annualSubscriptionBurn: number;
  activeSubscriptionCount: number;
  pausedSubscriptionCount: number;
  subscriptionAlerts: SubscriptionAlertItem[];
  upcomingRenewals: SubscriptionAlertItem[];
  overdueRenewals: SubscriptionAlertItem[];
  insights: SmartInsight[];
  trendData: Array<{
    monthKey: string;
    month: string;
    income: number;
    expense: number;
    net: number;
  }>;
}

export function getMonthlyEquivalent(sub: Subscription): number {
  return sub.billingCycle === 'Yearly' ? sub.amount / 12 : sub.amount;
}

export function getBudgetStatus(spent: number, effectiveBudget: number): BudgetStatus {
  if (effectiveBudget <= 0) {
    return spent > 0 ? 'exceeded' : 'unbudgeted';
  }
  const pct = (spent / effectiveBudget) * 100;
  if (pct >= 100) return 'exceeded';
  if (pct >= 80) return 'warning';
  return 'ok';
}

function getEffectiveMonthBudget(base: number, carryIn: number, enabled: boolean): number {
  return enabled ? base + carryIn : base;
}

function isSubscriptionLoggedInMonth(
  sub: Subscription,
  monthTransactions: Transaction[]
): boolean {
  const normalizedName = sub.name.trim().toLowerCase();
  return monthTransactions.some((t) => {
    if (t.type !== 'expense') return false;
    if (t.subscriptionId && t.subscriptionId === sub.id) return true;
    if (
      t.isRecurring &&
      t.note.toLowerCase().includes(normalizedName) &&
      Math.abs(t.amount - sub.amount) < 0.01
    ) {
      return true;
    }
    return false;
  });
}

function getSubscriptionScheduledAmountForMonth(
  sub: Subscription,
  monthKey: string
): number {
  if (sub.status !== 'Active') return 0;
  if (sub.billingCycle === 'Monthly') {
    return sub.amount;
  }
  // Yearly subscription: include full renewal if it falls in this month,
  // or its monthly amortized portion if not renewing this month?
  // For accurate Month-End Forecast of cash due in that month, include full charge if due in monthKey,
  // otherwise exclude from this month's cash spend (while total monthly burn card always shows amount / 12).
  return getMonthKey(sub.nextRenewalDate) === monthKey ? sub.amount : 0;
}

export function computeDashboardSummary(params: {
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgets: BudgetSettings;
  selectedMonthKey: string;
  todayDate: string;
  currency: CurrencyCode;
  defaultReminderDays: number;
}): MonthlySummary {
  const {
    transactions,
    subscriptions,
    budgets,
    selectedMonthKey,
    todayDate,
    currency,
    defaultReminderDays,
  } = params;

  const todayMonthKey = getMonthKey(todayDate);
  const { day: todayDay } = parseISODate(todayDate);
  const selectedParsed = parseMonthKey(selectedMonthKey);
  const daysInSelectedMonth = getDaysInMonth(selectedParsed.year, selectedParsed.month);

  // Group transactions by month
  const txByMonth = new Map<string, Transaction[]>();
  let earliestMonthKey = selectedMonthKey;
  let hasTx = false;

  for (const tx of transactions) {
    const mk = getMonthKey(tx.date);
    if (!hasTx || mk < earliestMonthKey) {
      earliestMonthKey = mk;
      hasTx = true;
    }
    const bucket = txByMonth.get(mk);
    if (bucket) {
      bucket.push(tx);
    } else {
      txByMonth.set(mk, [tx]);
    }
  }

  const endMonthKey = selectedMonthKey > todayMonthKey ? selectedMonthKey : todayMonthKey;
  const monthSequence = hasTx
    ? listMonthsBetween(earliestMonthKey, endMonthKey)
    : [selectedMonthKey];

  // Ensure selectedMonthKey is always reachable in ledger calculation
  const ledgerEnd = monthSequence[monthSequence.length - 1] ?? selectedMonthKey;
  const fullSequence =
    selectedMonthKey < (monthSequence[0] ?? selectedMonthKey)
      ? listMonthsBetween(selectedMonthKey, ledgerEnd)
      : monthSequence;

  // Carry-over chain calculation from earliest month with data
  let runningOverallCarry = 0;
  const runningCategoryCarry: Record<ExpenseCategory, number> = {
    Food: 0,
    Travel: 0,
    Rent: 0,
    Shopping: 0,
    Bills: 0,
    Other: 0,
  };

  const ledger: MonthlyLedgerRow[] = [];
  let selectedCategoryMetrics: CategoryBudgetMetric[] = EXPENSE_CATEGORIES.map((cat) => ({
    category: cat,
    baseBudget: budgets.categories[cat] ?? 0,
    carryOverIn: 0,
    effectiveBudget: budgets.categories[cat] ?? 0,
    spent: 0,
    remaining: budgets.categories[cat] ?? 0,
    carryOverOut: budgets.categories[cat] ?? 0,
    percentUsed: 0,
    status: getBudgetStatus(0, budgets.categories[cat] ?? 0),
  }));

  let selectedRow: MonthlyLedgerRow | undefined;

  for (const mk of fullSequence) {
    const monthTxs = txByMonth.get(mk) ?? [];
    const monthIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const monthExpenses = monthTxs.filter((t) => t.type === 'expense');
    const monthSpent = monthExpenses.reduce((sum, t) => sum + t.amount, 0);
    const recurringSpent = monthExpenses
      .filter((t) => t.isRecurring)
      .reduce((sum, t) => sum + t.amount, 0);
    const nonRecurringSpent = monthSpent - recurringSpent;

    const baseBudget = budgets.overallMonthly;
    const carryIn = hasTx && mk > earliestMonthKey ? runningOverallCarry : 0;
    const effectiveBudget = getEffectiveMonthBudget(baseBudget, carryIn, budgets.carryOverEnabled);
    const carryOut = effectiveBudget - monthSpent;

    const row: MonthlyLedgerRow = {
      monthKey: mk,
      label: formatMonthLabel(mk, 'short'),
      income: monthIncome,
      spent: monthSpent,
      nonRecurringSpent,
      recurringSpent,
      net: monthIncome - monthSpent,
      baseBudget,
      carryOverIn: carryIn,
      effectiveBudget,
      carryOverOut: carryOut,
    };
    ledger.push(row);

    // Per-category carry-over chain
    const catSpendMap: Record<ExpenseCategory, number> = {
      Food: 0,
      Travel: 0,
      Rent: 0,
      Shopping: 0,
      Bills: 0,
      Other: 0,
    };
    for (const tx of monthExpenses) {
      if (tx.category !== 'Income') {
        catSpendMap[tx.category] += tx.amount;
      }
    }

    const catMetricsForMonth: CategoryBudgetMetric[] = EXPENSE_CATEGORIES.map((cat) => {
      const catBase = budgets.categories[cat] ?? 0;
      const catCarryIn = hasTx && mk > earliestMonthKey ? runningCategoryCarry[cat] : 0;
      const catEffective = getEffectiveMonthBudget(catBase, catCarryIn, budgets.carryOverEnabled);
      const catSpent = catSpendMap[cat];
      const catRemaining = catEffective - catSpent;
      const pct = catEffective > 0 ? (catSpent / catEffective) * 100 : catSpent > 0 ? 100 : 0;
      runningCategoryCarry[cat] = catRemaining;
      return {
        category: cat,
        baseBudget: catBase,
        carryOverIn: catCarryIn,
        effectiveBudget: catEffective,
        spent: catSpent,
        remaining: catRemaining,
        carryOverOut: catRemaining,
        percentUsed: pct,
        status: getBudgetStatus(catSpent, catEffective),
      };
    });

    runningOverallCarry = carryOut;

    if (mk === selectedMonthKey) {
      selectedRow = row;
      selectedCategoryMetrics = catMetricsForMonth;
    }
  }

  if (!selectedRow) {
    selectedRow = {
      monthKey: selectedMonthKey,
      label: formatMonthLabel(selectedMonthKey, 'short'),
      income: 0,
      spent: 0,
      nonRecurringSpent: 0,
      recurringSpent: 0,
      net: 0,
      baseBudget: budgets.overallMonthly,
      carryOverIn: 0,
      effectiveBudget: budgets.overallMonthly,
      carryOverOut: budgets.overallMonthly,
    };
  }

  const selectedMonthTxs = txByMonth.get(selectedMonthKey) ?? [];
  const remainingBudget = selectedRow.effectiveBudget - selectedRow.spent;
  const percentUsed =
    selectedRow.effectiveBudget > 0
      ? (selectedRow.spent / selectedRow.effectiveBudget) * 100
      : selectedRow.spent > 0
      ? 100
      : 0;
  const overallStatus = getBudgetStatus(selectedRow.spent, selectedRow.effectiveBudget);

  // Days left & Safe-to-Spend daily amount
  let daysLeftInMonth = 0;
  if (selectedMonthKey === todayMonthKey) {
    daysLeftInMonth = Math.max(1, daysInSelectedMonth - todayDay + 1);
  } else if (selectedMonthKey > todayMonthKey) {
    daysLeftInMonth = daysInSelectedMonth;
  } else {
    daysLeftInMonth = 0;
  }

  const safeToSpendDaily =
    daysLeftInMonth > 0 ? Math.max(0, remainingBudget / daysLeftInMonth) : 0;

  // Subscriptions metrics & renewal alerts relative to configured todayDate
  const activeSubs = subscriptions.filter((s) => s.status === 'Active');
  const pausedSubs = subscriptions.filter((s) => s.status === 'Paused');
  const monthlySubscriptionBurn = activeSubs.reduce(
    (sum, s) => sum + getMonthlyEquivalent(s),
    0
  );
  const annualSubscriptionBurn = monthlySubscriptionBurn * 12;

  const subscriptionAlerts: SubscriptionAlertItem[] = subscriptions
    .map((sub) => {
      const daysUntil = diffDays(todayDate, sub.nextRenewalDate);
      const windowDays = sub.reminderDays > 0 ? sub.reminderDays : defaultReminderDays;
      const isOverdue = sub.status === 'Active' && daysUntil < 0;
      const isDueSoon = sub.status === 'Active' && daysUntil >= 0 && daysUntil <= windowDays;
      return {
        subscription: sub,
        daysUntil,
        monthlyEquivalent: getMonthlyEquivalent(sub),
        isOverdue,
        isDueSoon,
      };
    })
    .sort((a, b) => a.daysUntil - b.daysUntil);

  const overdueRenewals = subscriptionAlerts.filter((a) => a.isOverdue);
  const upcomingRenewals = subscriptionAlerts.filter((a) => a.isDueSoon);

  // Month-End Forecast using exact formula from problem statement:
  // Month-End Spend = (Non-recurring spend so far / Day of month * Days in month)
  //                 + All recurring expenses & subscriptions for that month
  const unloggedActiveSubscriptions = activeSubs.reduce((sum, sub) => {
    if (isSubscriptionLoggedInMonth(sub, selectedMonthTxs)) return sum;
    return sum + getSubscriptionScheduledAmountForMonth(sub, selectedMonthKey);
  }, 0);

  const totalRecurringForMonth = selectedRow.recurringSpent + unloggedActiveSubscriptions;

  let forecast: ForecastBreakdown;
  if (selectedMonthKey === todayMonthKey) {
    const nonRecurringSoFar = selectedMonthTxs
      .filter((t) => t.type === 'expense' && !t.isRecurring && t.date <= todayDate)
      .reduce((sum, t) => sum + t.amount, 0);
    const effectiveDay = Math.max(1, todayDay);
    const projectedNonRecurring = (nonRecurringSoFar / effectiveDay) * daysInSelectedMonth;
    const projectedTotal = projectedNonRecurring + totalRecurringForMonth;
    forecast = {
      mode: 'live',
      dayOfMonth: effectiveDay,
      daysInMonth: daysInSelectedMonth,
      nonRecurringSoFar,
      projectedNonRecurring,
      recurringTransactionsMonth: selectedRow.recurringSpent,
      unloggedActiveSubscriptions,
      activeSubscriptionsNormalized: monthlySubscriptionBurn,
      totalRecurringForMonth,
      projectedTotal,
      effectiveBudget: selectedRow.effectiveBudget,
      projectedVariance: projectedTotal - selectedRow.effectiveBudget,
    };
  } else if (selectedMonthKey < todayMonthKey) {
    forecast = {
      mode: 'closed',
      dayOfMonth: daysInSelectedMonth,
      daysInMonth: daysInSelectedMonth,
      nonRecurringSoFar: selectedRow.nonRecurringSpent,
      projectedNonRecurring: selectedRow.nonRecurringSpent,
      recurringTransactionsMonth: selectedRow.recurringSpent,
      unloggedActiveSubscriptions: 0,
      activeSubscriptionsNormalized: monthlySubscriptionBurn,
      totalRecurringForMonth: selectedRow.recurringSpent,
      projectedTotal: selectedRow.spent,
      effectiveBudget: selectedRow.effectiveBudget,
      projectedVariance: selectedRow.spent - selectedRow.effectiveBudget,
    };
  } else {
    forecast = {
      mode: 'future',
      dayOfMonth: 0,
      daysInMonth: daysInSelectedMonth,
      nonRecurringSoFar: 0,
      projectedNonRecurring: 0,
      recurringTransactionsMonth: selectedRow.recurringSpent,
      unloggedActiveSubscriptions,
      activeSubscriptionsNormalized: monthlySubscriptionBurn,
      totalRecurringForMonth,
      projectedTotal: totalRecurringForMonth,
      effectiveBudget: selectedRow.effectiveBudget,
      projectedVariance: totalRecurringForMonth - selectedRow.effectiveBudget,
    };
  }

  // Trend chart data (last 6 months ending at selectedMonthKey)
  const trendStart = shiftMonth(selectedMonthKey, -5);
  const trendMonths = listMonthsBetween(trendStart, selectedMonthKey);
  const ledgerMap = new Map(ledger.map((r) => [r.monthKey, r]));
  const trendData = trendMonths.map((mk) => {
    const r = ledgerMap.get(mk);
    return {
      monthKey: mk,
      month: formatMonthLabel(mk, 'short').split(' ')[0],
      income: r ? Math.round(r.income) : 0,
      expense: r ? Math.round(r.spent) : 0,
      net: r ? Math.round(r.net) : 0,
    };
  });

  // Smart Insights (compare selected month vs previous month, budgets, renewals, forecast)
  const prevMonthKey = shiftMonth(selectedMonthKey, -1);
  const prevMonthTxs = txByMonth.get(prevMonthKey) ?? [];
  const insights: SmartInsight[] = [];

  // 1. Forecast overrun / surplus
  if (forecast.mode === 'live' && selectedRow.effectiveBudget > 0) {
    if (forecast.projectedVariance > 0) {
      insights.push({
        id: 'forecast_over',
        severity: 'danger',
        title: `Projected to exceed budget by ${formatMoney(forecast.projectedVariance, currency)}`,
        detail: `At your current daily pace, ${formatMonthLabel(selectedMonthKey, 'short')} is tracking toward ${formatMoney(
          forecast.projectedTotal,
          currency
        )}.`,
      });
    } else {
      insights.push({
        id: 'forecast_ok',
        severity: 'positive',
        title: `Tracking ${formatMoney(Math.abs(forecast.projectedVariance), currency)} under budget`,
        detail: `Projected month-end spend is ${formatMoney(
          forecast.projectedTotal,
          currency
        )} vs. ${formatMoney(selectedRow.effectiveBudget, currency)} effective budget.`,
      });
    }
  }

  // 2. Biggest category surge vs previous month
  if (prevMonthTxs.length > 0 && selectedMonthTxs.length > 0) {
    let topSurge: { cat: ExpenseCategory; pct: number; current: number; prev: number } | null = null;
    for (const cat of EXPENSE_CATEGORIES) {
      if (cat === 'Rent') continue;
      const current = selectedMonthTxs
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      const prev = prevMonthTxs
        .filter((t) => t.type === 'expense' && t.category === cat)
        .reduce((s, t) => s + t.amount, 0);
      if (prev >= 200 && current > prev) {
        const pct = Math.round(((current - prev) / prev) * 100);
        if (pct >= 12 && (!topSurge || pct > topSurge.pct)) {
          topSurge = { cat, pct, current, prev };
        }
      }
    }
    if (topSurge) {
      insights.push({
        id: 'category_surge',
        severity: topSurge.pct >= 25 ? 'warning' : 'info',
        title: `You spent ${topSurge.pct}% more on ${topSurge.cat} this month`,
        detail: `${formatMoney(topSurge.current, currency)} in ${formatMonthLabel(
          selectedMonthKey,
          'short'
        )} vs. ${formatMoney(topSurge.prev, currency)} in ${formatMonthLabel(prevMonthKey, 'short')}.`,
      });
    }
  }

  // 3. Renewals due soon or overdue
  if (overdueRenewals.length > 0) {
    const overdueTotal = overdueRenewals.reduce((s, a) => s + a.subscription.amount, 0);
    insights.push({
      id: 'sub_overdue',
      severity: 'danger',
      title: `${overdueRenewals.length} overdue subscription${overdueRenewals.length > 1 ? 's' : ''} (${formatMoney(overdueTotal, currency)})`,
      detail: `${overdueRenewals.map((o) => o.subscription.name).slice(0, 2).join(', ')} passed its renewal date. Mark paid or pause it.`,
    });
  } else if (upcomingRenewals.length > 0) {
    const soonTotal = upcomingRenewals.reduce((s, a) => s + a.subscription.amount, 0);
    insights.push({
      id: 'sub_soon',
      severity: 'warning',
      title: `${upcomingRenewals.length} renewal${upcomingRenewals.length > 1 ? 's' : ''} due within ${defaultReminderDays} days (${formatMoney(soonTotal, currency)})`,
      detail: `Upcoming: ${upcomingRenewals
        .slice(0, 3)
        .map((u) => `${u.subscription.name} (${u.daysUntil === 0 ? 'today' : `in ${u.daysUntil}d`})`)
        .join(', ')}.`,
    });
  }

  // 4. Category budget warning/exceeded
  const exceededCats = selectedCategoryMetrics.filter((c) => c.status === 'exceeded' && c.baseBudget > 0);
  const warningCats = selectedCategoryMetrics.filter((c) => c.status === 'warning');
  if (exceededCats.length > 0) {
    insights.push({
      id: 'cat_exceeded',
      severity: 'danger',
      title: `${exceededCats.map((c) => c.category).join(', ')} exceeded budget`,
      detail: `${exceededCats[0].category} is at ${Math.round(exceededCats[0].percentUsed)}% of its ${formatMoney(
        exceededCats[0].effectiveBudget,
        currency
      )} effective limit.`,
    });
  } else if (warningCats.length > 0) {
    insights.push({
      id: 'cat_warning',
      severity: 'warning',
      title: `${warningCats.map((c) => c.category).join(', ')} approaching budget limit`,
      detail: `${warningCats[0].category} is at ${Math.round(warningCats[0].percentUsed)}% of its monthly allowance.`,
    });
  }

  // Fallback friendly insight if no data
  if (insights.length === 0) {
    insights.push({
      id: 'default_info',
      severity: 'info',
      title: hasTx ? 'Spending is steady this month' : 'Add transactions to unlock live insights',
      detail: hasTx
        ? `No category has crossed 80% of its budget or spiked sharply compared to last month.`
        : 'Log expenses or load demo data to see month-end forecasts, renewal warnings, and category trends.',
    });
  }

  const savingsRate =
    selectedRow.income > 0
      ? ((selectedRow.income - selectedRow.spent) / selectedRow.income) * 100
      : null;

  return {
    monthKey: selectedMonthKey,
    earliestMonthKey,
    income: selectedRow.income,
    spent: selectedRow.spent,
    net: selectedRow.net,
    savingsRate,
    baseBudget: selectedRow.baseBudget,
    carryOverIn: selectedRow.carryOverIn,
    effectiveBudget: selectedRow.effectiveBudget,
    remainingBudget,
    carryOverOut: selectedRow.carryOverOut,
    percentUsed,
    overallStatus,
    daysLeftInMonth,
    safeToSpendDaily,
    categoryMetrics: selectedCategoryMetrics,
    forecast,
    ledger,
    monthlySubscriptionBurn,
    annualSubscriptionBurn,
    activeSubscriptionCount: activeSubs.length,
    pausedSubscriptionCount: pausedSubs.length,
    subscriptionAlerts,
    upcomingRenewals,
    overdueRenewals,
    insights,
    trendData,
  };
}

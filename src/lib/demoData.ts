import { BudgetSettings, createId, Subscription, Transaction } from '../types';
import { addDays, getDaysInMonth, getMonthKey, parseISODate, shiftMonth, toISODate } from './dateUtils';

export const DEFAULT_BUDGETS: BudgetSettings = {
  overallMonthly: 42000,
  categories: {
    Food: 8500,
    Travel: 4500,
    Rent: 16000,
    Shopping: 6000,
    Bills: 4500,
    Other: 2500,
  },
  carryOverEnabled: true,
};

export function generateDemoData(todayDate: string): {
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgets: BudgetSettings;
} {
  const { day: todayDay } = parseISODate(todayDate);
  const currentMonth = getMonthKey(todayDate);
  const prevMonth = shiftMonth(currentMonth, -1);
  const twoMonthsAgo = shiftMonth(currentMonth, -2);

  const mkDate = (monthKey: string, day: number): string => {
    const [y, m] = monthKey.split('-').map(Number);
    return toISODate(y, m, Math.min(day, getDaysInMonth(y, m)));
  };

  // Keep current-month transactions on or before todayDate so live forecast is accurate
  const curDay = (preferred: number) => Math.max(1, Math.min(todayDay, preferred));

  const subscriptions: Subscription[] = [
    {
      id: 'sub_netflix',
      name: 'Netflix Standard',
      amount: 649,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: addDays(todayDate, 2),
      status: 'Active',
      reminderDays: 7,
      note: 'Shared family plan',
    },
    {
      id: 'sub_spotify',
      name: 'Spotify Student',
      amount: 59,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: addDays(todayDate, 5),
      status: 'Active',
      reminderDays: 7,
      note: 'Auto-debit UPI mandate',
    },
    {
      id: 'sub_cloud',
      name: 'Cloud Storage 2TB',
      amount: 650,
      billingCycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: addDays(todayDate, -2),
      status: 'Active',
      reminderDays: 7,
      note: 'Missed card retry — check mandate',
    },
    {
      id: 'sub_prime',
      name: 'Amazon Prime',
      amount: 1499,
      billingCycle: 'Yearly',
      category: 'Shopping',
      nextRenewalDate: addDays(todayDate, 19),
      status: 'Active',
      reminderDays: 7,
      note: 'Annual student cashback plan',
    },
    {
      id: 'sub_github',
      name: 'Figma Pro Seat',
      amount: 1100,
      billingCycle: 'Monthly',
      category: 'Other',
      nextRenewalDate: addDays(todayDate, 14),
      status: 'Active',
      reminderDays: 7,
      note: 'Design prototyping tool',
    },
    {
      id: 'sub_gym',
      name: 'Cult.fit Pass',
      amount: 1299,
      billingCycle: 'Monthly',
      category: 'Other',
      nextRenewalDate: addDays(todayDate, 25),
      status: 'Paused',
      reminderDays: 7,
      note: 'Paused during semester exams',
    },
  ];

  const transactions: Transaction[] = [
    // --- Two Months Ago (under budget -> generates positive carry-over!) ---
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 1), type: 'income', category: 'Income', amount: 52000, note: 'Monthly allowance & freelance UI gig' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 2), type: 'expense', category: 'Rent', amount: 15500, note: 'PG & hostel rent', isRecurring: true },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 5), type: 'expense', category: 'Food', amount: 2400, note: 'Mess pass & groceries' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 9), type: 'expense', category: 'Travel', amount: 1450, note: 'Metro card & cab rides' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 11), type: 'expense', category: 'Bills', amount: 1358, note: 'Internet & mobile bills', isRecurring: true },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 14), type: 'expense', category: 'Food', amount: 2100, note: 'Weekend dinners' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 18), type: 'expense', category: 'Shopping', amount: 3200, note: 'Winter hoodie & sneakers' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 22), type: 'expense', category: 'Travel', amount: 1800, note: 'Train ticket home' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 24), type: 'expense', category: 'Food', amount: 1950, note: 'Coffee & snacks' },
    { id: createId('tx'), date: mkDate(twoMonthsAgo, 27), type: 'expense', category: 'Other', amount: 1100, note: 'Notebooks & printing' },

    // --- Last Month (slightly over budget on Shopping, moderate overall) ---
    { id: createId('tx'), date: mkDate(prevMonth, 1), type: 'income', category: 'Income', amount: 54000, note: 'Monthly allowance & hackathon prize' },
    { id: createId('tx'), date: mkDate(prevMonth, 2), type: 'expense', category: 'Rent', amount: 15500, note: 'PG & hostel rent', isRecurring: true },
    { id: createId('tx'), date: mkDate(prevMonth, 4), type: 'expense', category: 'Food', amount: 2600, note: 'Weekly groceries & fruits' },
    { id: createId('tx'), date: mkDate(prevMonth, 8), type: 'expense', category: 'Bills', amount: 1450, note: 'Broadband & electricity share', isRecurring: true },
    { id: createId('tx'), date: mkDate(prevMonth, 10), type: 'expense', category: 'Travel', amount: 1600, note: 'Local commutes & airport drop' },
    { id: createId('tx'), date: mkDate(prevMonth, 12), type: 'expense', category: 'Food', amount: 2200, note: 'Team dinner after lab' },
    { id: createId('tx'), date: mkDate(prevMonth, 16), type: 'expense', category: 'Shopping', amount: 5800, note: 'Mechanical keyboard & headphones' },
    { id: createId('tx'), date: mkDate(prevMonth, 20), type: 'expense', category: 'Food', amount: 1850, note: 'Cafeteria & Zomato orders' },
    { id: createId('tx'), date: mkDate(prevMonth, 23), type: 'expense', category: 'Bills', amount: 649, note: 'Netflix Standard', isRecurring: true, subscriptionId: 'sub_netflix' },
    { id: createId('tx'), date: mkDate(prevMonth, 26), type: 'expense', category: 'Travel', amount: 2100, note: 'Weekend trip fuel split' },
    { id: createId('tx'), date: mkDate(prevMonth, 28), type: 'expense', category: 'Other', amount: 1450, note: 'Course textbook & cloud credits' },

    // --- Current Month (Food surge + approaching/exceeded alerts for demo impact) ---
    { id: createId('tx'), date: mkDate(currentMonth, curDay(1)), type: 'income', category: 'Income', amount: 48000, note: 'Monthly allowance' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(2)), type: 'expense', category: 'Rent', amount: 15500, note: 'PG & hostel rent', isRecurring: true },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(3)), type: 'expense', category: 'Food', amount: 3100, note: 'Monthly groceries & pantry stock' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(5)), type: 'expense', category: 'Bills', amount: 1650, note: 'Wi-Fi & electricity bill', isRecurring: true },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(7)), type: 'expense', category: 'Travel', amount: 1350, note: 'Metro pass & cab rides' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(10)), type: 'expense', category: 'Food', amount: 2850, note: 'Swiggy/Zomato dinners during sprint' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(12)), type: 'expense', category: 'Shopping', amount: 4950, note: 'Backpack & jacket sale' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(15)), type: 'income', category: 'Income', amount: 12000, note: 'Freelance landing page payout' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(16)), type: 'expense', category: 'Food', amount: 2150, note: 'Group celebration dinner' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(19)), type: 'expense', category: 'Travel', amount: 2400, note: 'Intercity bus & local rides' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(22)), type: 'expense', category: 'Food', amount: 1450, note: 'Cafeteria & specialty coffee' },
    { id: createId('tx'), date: mkDate(currentMonth, curDay(24)), type: 'expense', category: 'Other', amount: 1150, note: 'Domain renewal & stationery' },
  ];

  return {
    transactions,
    subscriptions,
    budgets: { ...DEFAULT_BUDGETS, categories: { ...DEFAULT_BUDGETS.categories } },
  };
}

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AppSettings,
  BillingCycle,
  BudgetSettings,
  Category,
  createId,
  CurrencyCode,
  ExpenseCategory,
  Subscription,
  SubscriptionStatus,
  ThemeMode,
  Transaction,
  TransactionType,
} from '../types';
import { getRealTodayISO, isValidISODate } from './dateUtils';
import { DEFAULT_BUDGETS, generateDemoData } from './demoData';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  email: string;
  budgets: BudgetSettings;
  settings: AppSettings;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeString(value: string | undefined | null, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function clampNumber(value: number, min: number, max: number): number {
  const safe = Number.isFinite(value) ? value : min;
  return Math.max(min, Math.min(max, Math.round(safe * 100) / 100));
}

function mapDocToProfile(data: Record<string, unknown>, fallbackUid: string): UserProfileDoc {
  const currency = ['INR', 'USD', 'EUR', 'GBP'].includes(String(data.currency))
    ? (data.currency as CurrencyCode)
    : 'INR';
  const theme: ThemeMode = data.theme === 'dark' ? 'dark' : 'light';
  const rawDate = String(data.todayDate ?? '');
  const todayDate = isValidISODate(rawDate) ? rawDate : getRealTodayISO();

  return {
    uid: String(data.uid ?? fallbackUid),
    displayName: String(data.displayName ?? ''),
    email: String(data.email ?? ''),
    budgets: {
      overallMonthly: Number(data.overallMonthly ?? DEFAULT_BUDGETS.overallMonthly),
      categories: {
        Food: Number(data.budgetFood ?? DEFAULT_BUDGETS.categories.Food),
        Travel: Number(data.budgetTravel ?? DEFAULT_BUDGETS.categories.Travel),
        Rent: Number(data.budgetRent ?? DEFAULT_BUDGETS.categories.Rent),
        Shopping: Number(data.budgetShopping ?? DEFAULT_BUDGETS.categories.Shopping),
        Bills: Number(data.budgetBills ?? DEFAULT_BUDGETS.categories.Bills),
        Other: Number(data.budgetOther ?? DEFAULT_BUDGETS.categories.Other),
      },
      carryOverEnabled: typeof data.carryOverEnabled === 'boolean' ? data.carryOverEnabled : true,
    },
    settings: {
      todayDate,
      currency,
      theme,
      defaultReminderDays: Number(data.defaultReminderDays ?? 7),
    },
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfileDoc> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapDocToProfile(snap.data() as Record<string, unknown>, user.uid);
    }
    const realToday = getRealTodayISO();
    const payload = {
      uid: user.uid,
      displayName: sanitizeString(user.displayName || user.email?.split('@')[0] || 'User', 100),
      email: sanitizeString(user.email || '', 160),
      overallMonthly: DEFAULT_BUDGETS.overallMonthly,
      budgetFood: DEFAULT_BUDGETS.categories.Food,
      budgetTravel: DEFAULT_BUDGETS.categories.Travel,
      budgetRent: DEFAULT_BUDGETS.categories.Rent,
      budgetShopping: DEFAULT_BUDGETS.categories.Shopping,
      budgetBills: DEFAULT_BUDGETS.categories.Bills,
      budgetOther: DEFAULT_BUDGETS.categories.Other,
      carryOverEnabled: true,
      currency: 'INR',
      todayDate: realToday,
      theme: 'light',
      defaultReminderDays: 7,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return mapDocToProfile(payload, user.uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserBudgets(uid: string, budgets: BudgetSettings): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      overallMonthly: clampNumber(budgets.overallMonthly, 0, 1_000_000_000),
      budgetFood: clampNumber(budgets.categories.Food, 0, 1_000_000_000),
      budgetTravel: clampNumber(budgets.categories.Travel, 0, 1_000_000_000),
      budgetRent: clampNumber(budgets.categories.Rent, 0, 1_000_000_000),
      budgetShopping: clampNumber(budgets.categories.Shopping, 0, 1_000_000_000),
      budgetBills: clampNumber(budgets.categories.Bills, 0, 1_000_000_000),
      budgetOther: clampNumber(budgets.categories.Other, 0, 1_000_000_000),
      carryOverEnabled: Boolean(budgets.carryOverEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserSettings(
  uid: string,
  settings: AppSettings,
  displayName?: string,
  email?: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      currency: settings.currency,
      todayDate: isValidISODate(settings.todayDate) ? settings.todayDate : getRealTodayISO(),
      theme: settings.theme,
      defaultReminderDays: clampNumber(settings.defaultReminderDays || 7, 1, 60),
      updatedAt: serverTimestamp(),
    };
    if (displayName !== undefined) {
      updatePayload.displayName = sanitizeString(displayName, 100);
    }
    if (email !== undefined) {
      updatePayload.email = sanitizeString(email, 160);
    }
    await updateDoc(doc(db, 'users', uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserTransactions(
  uid: string,
  onData: (txs: Transaction[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('userId', '==', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Transaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date),
          type: data.type === 'income' ? 'income' : 'expense',
          category: data.category as Category,
          amount: Number(data.amount),
          note: String(data.note ?? ''),
          isRecurring: Boolean(data.isRecurring),
          subscriptionId:
            typeof data.subscriptionId === 'string' && data.subscriptionId.length > 0
              ? data.subscriptionId
              : undefined,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeUserSubscriptions(
  uid: string,
  onData: (subs: Subscription[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/subscriptions`;
  const q = query(
    collection(db, 'users', uid, 'subscriptions'),
    where('userId', '==', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Subscription[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name),
          amount: Number(data.amount),
          billingCycle: data.billingCycle === 'Yearly' ? 'Yearly' : 'Monthly',
          category: data.category as ExpenseCategory,
          nextRenewalDate: String(data.nextRenewalDate),
          status: data.status === 'Paused' ? 'Paused' : 'Active',
          reminderDays: Number(data.reminderDays ?? 7),
          note: data.note ? String(data.note) : undefined,
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

function buildTransactionPayload(
  uid: string,
  data: Omit<Transaction, 'id'>,
  isCreate: boolean
): Record<string, unknown> {
  const safeType: TransactionType = data.type === 'income' ? 'income' : 'expense';
  const safeCategory: Category =
    safeType === 'income' ? 'Income' : data.category === 'Income' ? 'Other' : data.category;
  const payload: Record<string, unknown> = {
    userId: uid,
    date: data.date,
    type: safeType,
    category: safeCategory,
    amount: clampNumber(data.amount, 0.01, 1_000_000_000),
    note: sanitizeString(data.note || safeCategory, 200),
    isRecurring: safeType === 'expense' ? Boolean(data.isRecurring) : false,
    updatedAt: serverTimestamp(),
  };
  if (data.subscriptionId && VALID_ID_RE.test(data.subscriptionId)) {
    payload.subscriptionId = data.subscriptionId;
  }
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildSubscriptionPayload(
  uid: string,
  data: Omit<Subscription, 'id'>,
  isCreate: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    userId: uid,
    name: sanitizeString(data.name, 100),
    amount: clampNumber(data.amount, 0.01, 1_000_000_000),
    billingCycle: (data.billingCycle === 'Yearly' ? 'Yearly' : 'Monthly') as BillingCycle,
    category: data.category,
    nextRenewalDate: data.nextRenewalDate,
    status: (data.status === 'Paused' ? 'Paused' : 'Active') as SubscriptionStatus,
    reminderDays: clampNumber(data.reminderDays || 7, 1, 60),
    note: sanitizeString(data.note ?? '', 200),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export async function addTransactionDoc(
  uid: string,
  data: Omit<Transaction, 'id'>
): Promise<string> {
  const id = createId('tx');
  const path = `users/${uid}/transactions/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'transactions', id),
      buildTransactionPayload(uid, data, true)
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransactionDoc(
  uid: string,
  txId: string,
  data: Omit<Transaction, 'id'>
): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    const updateData = buildTransactionPayload(uid, data, false);
    delete updateData.userId;
    await updateDoc(doc(db, 'users', uid, 'transactions', txId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransactionDoc(uid: string, txId: string): Promise<void> {
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchAddTransactions(
  uid: string,
  txList: Transaction[]
): Promise<void> {
  const path = `users/${uid}/transactions`;
  try {
    const CHUNK = 400;
    for (let i = 0; i < txList.length; i += CHUNK) {
      const batch = writeBatch(db);
      const slice = txList.slice(i, i + CHUNK);
      for (const tx of slice) {
        const id = VALID_ID_RE.test(tx.id) ? tx.id : createId('tx');
        batch.set(
          doc(db, 'users', uid, 'transactions', id),
          buildTransactionPayload(uid, tx, true)
        );
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addSubscriptionDoc(
  uid: string,
  data: Omit<Subscription, 'id'>
): Promise<string> {
  const id = createId('sub');
  const path = `users/${uid}/subscriptions/${id}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'subscriptions', id),
      buildSubscriptionPayload(uid, data, true)
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubscriptionDoc(
  uid: string,
  subId: string,
  data: Omit<Subscription, 'id'>
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    const updateData = buildSubscriptionPayload(uid, data, false);
    delete updateData.userId;
    await updateDoc(doc(db, 'users', uid, 'subscriptions', subId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleSubscriptionStatusDoc(
  uid: string,
  subId: string,
  status: SubscriptionStatus
): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'subscriptions', subId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubscriptionDoc(uid: string, subId: string): Promise<void> {
  const path = `users/${uid}/subscriptions/${subId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'subscriptions', subId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function markSubscriptionPaidAtomic(
  uid: string,
  sub: Subscription,
  txData: Omit<Transaction, 'id'>,
  nextRenewalDate: string
): Promise<void> {
  const path = `users/${uid}/subscriptions/${sub.id}`;
  try {
    const batch = writeBatch(db);
    const txId = createId('tx');
    batch.set(
      doc(db, 'users', uid, 'transactions', txId),
      buildTransactionPayload(uid, txData, true)
    );
    batch.update(doc(db, 'users', uid, 'subscriptions', sub.id), {
      nextRenewalDate,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedDemoDataToFirestore(
  uid: string,
  todayDate: string,
  existingSubIds: Set<string> = new Set()
): Promise<void> {
  const demo = generateDemoData(todayDate);
  const path = `users/${uid}`;
  try {
    const batch = writeBatch(db);
    // Keep budgets synced too
    batch.update(doc(db, 'users', uid), {
      overallMonthly: demo.budgets.overallMonthly,
      budgetFood: demo.budgets.categories.Food,
      budgetTravel: demo.budgets.categories.Travel,
      budgetRent: demo.budgets.categories.Rent,
      budgetShopping: demo.budgets.categories.Shopping,
      budgetBills: demo.budgets.categories.Bills,
      budgetOther: demo.budgets.categories.Other,
      carryOverEnabled: demo.budgets.carryOverEnabled,
      updatedAt: serverTimestamp(),
    });
    for (const sub of demo.subscriptions) {
      const subRef = doc(db, 'users', uid, 'subscriptions', sub.id);
      if (existingSubIds.has(sub.id)) {
        const updatePayload = buildSubscriptionPayload(uid, sub, false);
        delete updatePayload.userId;
        batch.update(subRef, updatePayload);
      } else {
        batch.set(subRef, buildSubscriptionPayload(uid, sub, true));
      }
    }
    for (const tx of demo.transactions) {
      batch.set(
        doc(db, 'users', uid, 'transactions', tx.id),
        buildTransactionPayload(uid, tx, true)
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAllUserDataFromFirestore(
  uid: string,
  transactions: Transaction[],
  subscriptions: Subscription[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const allRefs = [
      ...transactions.map((t) => doc(db, 'users', uid, 'transactions', t.id)),
      ...subscriptions.map((s) => doc(db, 'users', uid, 'subscriptions', s.id)),
    ];
    const CHUNK = 400;
    for (let i = 0; i < allRefs.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const ref of allRefs.slice(i, i + CHUNK)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

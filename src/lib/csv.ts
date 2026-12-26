import {
  Category,
  createId,
  CsvImportSummary,
  EXPENSE_CATEGORIES,
  Subscription,
  Transaction,
  TransactionType,
} from '../types';
import { isValidISODate } from './dateUtils';

function escapeCsvCell(value: string | number | boolean | undefined): string {
  let str = String(value ?? '');
  // Guard against CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCsv(transactions: Transaction[]): string {
  const header = ['date', 'type', 'category', 'amount', 'note', 'recurring'].join(',');
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) =>
      [
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.amount),
        escapeCsvCell(tx.note),
        escapeCsvCell(tx.isRecurring ? 'true' : 'false'),
      ].join(',')
    );
  return [header, ...rows].join('\n');
}

export function exportSubscriptionsCsv(subscriptions: Subscription[]): string {
  const header = [
    'name',
    'amount',
    'billingCycle',
    'category',
    'nextRenewalDate',
    'status',
    'reminderDays',
    'note',
  ].join(',');
  const rows = subscriptions.map((sub) =>
    [
      escapeCsvCell(sub.name),
      escapeCsvCell(sub.amount),
      escapeCsvCell(sub.billingCycle),
      escapeCsvCell(sub.category),
      escapeCsvCell(sub.nextRenewalDate),
      escapeCsvCell(sub.status),
      escapeCsvCell(sub.reminderDays),
      escapeCsvCell(sub.note ?? ''),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export function getSampleTransactionsCsv(todayDate: string): string {
  const prefix = todayDate.slice(0, 7);
  return [
    'date,type,category,amount,note',
    `${prefix}-02,income,Income,55000,Monthly stipend`,
    `${prefix}-03,expense,Food,480,Lunch with project team`,
    `${prefix}-05,expense,Travel,1200,Metro pass top-up`,
    `${prefix}-06,expense,Shopping,1850,Study lamp and desk mat`,
    `${prefix}-07,expense,Bills,649,Mobile fiber recharge`,
    `${prefix}-03,expense,Food,480,Lunch with project team`, // exact duplicate test row
    `invalid-date,expense,Food,250,Bad date row`, // rejected test row
    `${prefix}-08,expense,Food,-120,Negative amount row`, // rejected test row
  ].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// RFC-4180 compliant single-pass CSV parser
function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const cleaned = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function makeDuplicateKey(tx: Pick<Transaction, 'date' | 'type' | 'category' | 'amount' | 'note'>): string {
  return [
    tx.date.trim(),
    tx.type.trim().toLowerCase(),
    tx.category.trim().toLowerCase(),
    Number(tx.amount).toFixed(2),
    tx.note.trim().toLowerCase(),
  ].join('|');
}

const VALID_EXPENSE_CATEGORY_MAP = new Map<string, Category>(
  EXPENSE_CATEGORIES.map((c) => [c.toLowerCase(), c])
);

export const REQUIRED_CSV_COLUMNS = ['date', 'type', 'category', 'amount'] as const;
const KNOWN_CSV_HEADERS = new Set<string>([...REQUIRED_CSV_COLUMNS, 'note', 'recurring']);

export function importTransactionsFromCsv(
  csvText: string,
  existingTransactions: Transaction[]
): { newTransactions: Transaction[]; summary: CsvImportSummary } {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    return {
      newTransactions: [],
      summary: {
        totalRows: 0,
        imported: 0,
        skipped: 0,
        rejected: 0,
        errors: [{ row: 0, reason: 'CSV content is empty.', raw: '' }],
      },
    };
  }

  // Detect header row flexibly
  const firstRowLower = rows[0].map((c) => c.trim().toLowerCase());
  const looksLikeHeader = firstRowLower.some((cell) => KNOWN_CSV_HEADERS.has(cell));
  const missingRequired = looksLikeHeader
    ? REQUIRED_CSV_COLUMNS.filter((col) => !firstRowLower.includes(col))
    : [];

  if (missingRequired.length > 0) {
    return {
      newTransactions: [],
      summary: {
        totalRows: Math.max(0, rows.length - 1),
        imported: 0,
        skipped: 0,
        rejected: Math.max(0, rows.length - 1),
        errors: [
          {
            row: 1,
            reason: `Missing required column${missingRequired.length > 1 ? 's' : ''}: ${missingRequired.join(', ')}. Required CSV columns are: ${REQUIRED_CSV_COLUMNS.join(', ')}.`,
            raw: rows[0].join(','),
          },
        ],
      },
    };
  }

  const hasHeader = looksLikeHeader;
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const colIndex = {
    date: hasHeader ? firstRowLower.indexOf('date') : 0,
    type: hasHeader ? firstRowLower.indexOf('type') : 1,
    category: hasHeader ? firstRowLower.indexOf('category') : 2,
    amount: hasHeader ? firstRowLower.indexOf('amount') : 3,
    note: hasHeader ? firstRowLower.indexOf('note') : 4,
    recurring: hasHeader ? firstRowLower.indexOf('recurring') : 5,
  };

  const seenKeys = new Set<string>(existingTransactions.map(makeDuplicateKey));
  const newTransactions: Transaction[] = [];
  const errors: CsvImportSummary['errors'] = [];
  let skipped = 0;
  let rejected = 0;

  dataRows.forEach((cols, idx) => {
    const rowNumber = hasHeader ? idx + 2 : idx + 1;
    const raw = cols.join(',');

    const dateVal = (cols[colIndex.date] ?? '').trim();
    const typeVal = (cols[colIndex.type] ?? '').trim().toLowerCase();
    const categoryVal = (cols[colIndex.category] ?? '').trim();
    const amountRaw = (cols[colIndex.amount] ?? '').trim().replace(/[₹$€£,\s]/g, '');
    const noteVal = colIndex.note >= 0 ? (cols[colIndex.note] ?? '').trim() : '';
    const recurringVal =
      colIndex.recurring >= 0 ? (cols[colIndex.recurring] ?? '').trim().toLowerCase() : '';

    if (!isValidISODate(dateVal)) {
      rejected++;
      errors.push({
        row: rowNumber,
        reason: `Invalid date "${dateVal}" (expected YYYY-MM-DD)`,
        raw,
      });
      return;
    }

    if (typeVal !== 'expense' && typeVal !== 'income') {
      rejected++;
      errors.push({
        row: rowNumber,
        reason: `Invalid type "${typeVal}" (must be expense or income)`,
        raw,
      });
      return;
    }

    const amountVal = Number(amountRaw);
    if (!amountRaw || !Number.isFinite(amountVal) || amountVal <= 0) {
      rejected++;
      errors.push({
        row: rowNumber,
        reason: `Invalid amount "${cols[colIndex.amount] ?? ''}" (must be > 0)`,
        raw,
      });
      return;
    }

    let normalizedCategory: Category;
    if (typeVal === 'income') {
      normalizedCategory = 'Income';
    } else {
      const matched = VALID_EXPENSE_CATEGORY_MAP.get(categoryVal.toLowerCase());
      if (!matched) {
        rejected++;
        errors.push({
          row: rowNumber,
          reason: `Unknown category "${categoryVal}" (use Food, Travel, Rent, Shopping, Bills, or Other)`,
          raw,
        });
        return;
      }
      normalizedCategory = matched;
    }

    const txType: TransactionType = typeVal;
    const roundedAmount = Math.round(amountVal * 100) / 100;
    const candidate = {
      date: dateVal,
      type: txType,
      category: normalizedCategory,
      amount: roundedAmount,
      note: noteVal || normalizedCategory,
    };

    const dupKey = makeDuplicateKey(candidate);
    if (seenKeys.has(dupKey)) {
      skipped++;
      return;
    }

    seenKeys.add(dupKey);
    newTransactions.push({
      id: createId('tx'),
      ...candidate,
      isRecurring: recurringVal === 'true' || recurringVal === 'yes' || recurringVal === '1',
    });
  });

  return {
    newTransactions,
    summary: {
      totalRows: dataRows.length,
      imported: newTransactions.length,
      skipped,
      rejected,
      errors,
    },
  };
}

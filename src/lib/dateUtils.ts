const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

export function getRealTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidISODate(value: string): boolean {
  const match = DATE_RE.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1970 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function parseISODate(dateStr: string): { year: number; month: number; day: number } {
  const match = DATE_RE.exec(dateStr);
  if (!match) {
    const fallback = getRealTodayISO();
    return parseISODate(fallback);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function toISODate(year: number, month: number, day: number): string {
  const maxDay = getDaysInMonth(year, month);
  const clamped = Math.max(1, Math.min(day, maxDay));
  return `${year}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function getDaysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const match = MONTH_RE.exec(monthKey);
  if (!match) {
    const { year, month } = parseISODate(getRealTodayISO());
    return { year, month };
  }
  return { year: Number(match[1]), month: Number(match[2]) };
}

export function shiftMonth(monthKey: string, delta: number): string {
  const { year, month } = parseMonthKey(monthKey);
  const totalMonths = year * 12 + (month - 1) + delta;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;
  return `${newYear}-${String(newMonth).padStart(2, '0')}`;
}

export function listMonthsBetween(startMonthKey: string, endMonthKey: string): string[] {
  if (startMonthKey > endMonthKey) return [];
  const months: string[] = [];
  let cursor = startMonthKey;
  let guard = 0;
  while (cursor <= endMonthKey && guard < 120) {
    months.push(cursor);
    cursor = shiftMonth(cursor, 1);
    guard++;
  }
  return months;
}

export function diffDays(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86400000);
}

export function addDays(dateISO: string, days: number): string {
  const { year, month, day } = parseISODate(dateISO);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function advanceRenewalDate(dateISO: string, cycle: 'Monthly' | 'Yearly'): string {
  const { year, month, day } = parseISODate(dateISO);
  if (cycle === 'Yearly') {
    return toISODate(year + 1, month, day);
  }
  const nextMonthKey = shiftMonth(`${year}-${String(month).padStart(2, '0')}`, 1);
  const next = parseMonthKey(nextMonthKey);
  return toISODate(next.year, next.month, day);
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatMonthLabel(monthKey: string, style: 'short' | 'long' = 'long'): string {
  const { year, month } = parseMonthKey(monthKey);
  const names = style === 'short' ? SHORT_MONTHS : LONG_MONTHS;
  return `${names[month - 1]} ${year}`;
}

export function formatDisplayDate(dateISO: string, includeYear = false): string {
  if (!isValidISODate(dateISO)) return dateISO;
  const { year, month, day } = parseISODate(dateISO);
  return includeYear
    ? `${day} ${SHORT_MONTHS[month - 1]} ${year}`
    : `${day} ${SHORT_MONTHS[month - 1]}`;
}

export function getMonthDateBounds(monthKey: string): { start: string; end: string } {
  const { year, month } = parseMonthKey(monthKey);
  const days = getDaysInMonth(year, month);
  return {
    start: `${monthKey}-01`,
    end: `${monthKey}-${String(days).padStart(2, '0')}`,
  };
}

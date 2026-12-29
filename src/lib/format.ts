import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isToday,
  isTomorrow,
  isYesterday,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { BankAccount, CurrencyCode, Transaction } from '../types';

export function formatMoney(
  value: number,
  currency: CurrencyCode,
  options?: { compact?: boolean; signed?: boolean },
): string {
  const abs = Math.abs(Number.isFinite(value) ? value : 0);
  const maxFrac = currency === 'JPY' ? 0 : options?.compact ? 0 : 2;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    notation: options?.compact && abs >= 10000 ? 'compact' : 'standard',
    minimumFractionDigits: currency === 'JPY' || (options?.compact && abs >= 1000) ? 0 : maxFrac,
    maximumFractionDigits: maxFrac,
  }).format(abs);

  if (options?.signed) {
    if (value > 0.004) return `+${formatted}`;
    if (value < -0.004) return `-${formatted}`;
    return formatted;
  }
  return value < -0.004 ? `-${formatted}` : formatted;
}

export function formatPercent(value: number, total: number): string {
  if (!total || total <= 0 || !Number.isFinite(value)) return '0%';
  const pct = (value / total) * 100;
  if (pct > 0 && pct < 1) return '<1%';
  return `${pct.toFixed(pct >= 10 ? 0 : 1)}%`;
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function shiftIsoDay(isoDate: string, days: number): string {
  return format(addDays(parseISO(isoDate), days), 'yyyy-MM-dd');
}

export function isValidIsoDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function formatDayHeading(isoDate: string): string {
  const d = parseISO(isoDate);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  if (isTomorrow(d)) return 'Tomorrow';
  return format(d, 'EEEE');
}

export function formatDayFull(isoDate: string): string {
  return format(parseISO(isoDate), 'MMMM d, yyyy');
}

export function getSurroundingDays(centerIso: string, radius = 3): string[] {
  const days: string[] = [];
  for (let i = -radius; i <= radius; i++) {
    days.push(shiftIsoDay(centerIso, i));
  }
  return days;
}

export function getPeriodRange(
  anchorDate: Date,
  mode: 'week' | 'month',
): { start: Date; end: Date; startIso: string; endIso: string; label: string } {
  if (mode === 'week') {
    const start = startOfWeek(anchorDate, { weekStartsOn: 1 });
    const end = endOfWeek(anchorDate, { weekStartsOn: 1 });
    const sameMonth = start.getMonth() === end.getMonth();
    const label = sameMonth
      ? `${format(start, 'MMM d')} – ${format(end, 'd, yyyy')}`
      : `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
    return {
      start,
      end,
      startIso: format(start, 'yyyy-MM-dd'),
      endIso: format(end, 'yyyy-MM-dd'),
      label,
    };
  }
  const start = startOfMonth(anchorDate);
  const end = endOfMonth(anchorDate);
  return {
    start,
    end,
    startIso: format(start, 'yyyy-MM-dd'),
    endIso: format(end, 'yyyy-MM-dd'),
    label: format(start, 'MMMM yyyy'),
  };
}

export function stepPeriodAnchor(
  anchorDate: Date,
  mode: 'week' | 'month',
  delta: number,
): Date {
  return mode === 'week' ? addWeeks(anchorDate, delta) : addMonths(anchorDate, delta);
}

function csvEscape(cell: string | number): string {
  const str = String(cell);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsCsv(
  transactions: Transaction[],
  accounts: BankAccount[],
  filename: string,
): void {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const header = ['Date', 'Type', 'Title', 'Category', 'Amount', 'Fee', 'Account', 'To Account', 'Note'];
  const rows = transactions.map((tx) => [
    tx.date,
    tx.type,
    tx.title,
    tx.category,
    tx.amount.toFixed(2),
    (tx.fee || 0).toFixed(2),
    accountMap.get(tx.accountId) ?? tx.accountId,
    tx.toAccountId ? accountMap.get(tx.toAccountId) ?? tx.toAccountId : '',
    tx.note,
  ]);
  const csv = [header, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

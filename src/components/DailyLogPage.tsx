import { useMemo } from 'react';
import { format, parseISO } from 'date-fns';
import { Banknote, Calendar, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  formatDayFull,
  formatDayHeading,
  formatMoney,
  getSurroundingDays,
  shiftIsoDay,
  todayIso,
} from '../lib/format';
import {
  CASH_WITHDRAWAL_CATEGORY,
  type BankAccount,
  type CurrencyCode,
  type DrawerEntryMode,
  type Transaction,
} from '../types';
import { TransactionRow } from './TransactionRow';

interface DailyLogPageProps {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  accounts: BankAccount[];
  transactions: Transaction[];
  currency: CurrencyCode;
  loading: boolean;
  onLogForDay: (date: string, mode?: DrawerEntryMode) => void;
  onEditTransaction: (tx: Transaction) => void;
}

export function DailyLogPage({
  selectedDate,
  onSelectDate,
  accounts,
  transactions,
  currency,
  loading,
  onLogForDay,
  onEditTransaction,
}: DailyLogPageProps) {
  const accountsById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const countByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      map.set(tx.date, (map.get(tx.date) ?? 0) + 1);
    }
    return map;
  }, [transactions]);

  const dayEntries = useMemo(
    () => transactions.filter((tx) => tx.date === selectedDate),
    [transactions, selectedDate],
  );

  const daySummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let withdrawn = 0;
    for (const tx of dayEntries) {
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount + (tx.fee || 0);
      else if (tx.type === 'transfer') {
        if (tx.category === CASH_WITHDRAWAL_CATEGORY) withdrawn += tx.amount;
        if (tx.fee > 0) expense += tx.fee;
      }
    }
    return { income, expense, withdrawn, net: income - expense };
  }, [dayEntries]);

  const stripDays = useMemo(() => getSurroundingDays(selectedDate, 3), [selectedDate]);
  const today = todayIso();
  const isTodaySelected = selectedDate === today;

  return (
    <div className="space-y-6">
      {/* Header + Day Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {formatDayHeading(selectedDate)}
          </h1>
          <p className="text-sm text-ink-secondary mt-1">{formatDayFull(selectedDate)}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-lg bg-surface border border-line overflow-hidden h-10">
            <button
              type="button"
              onClick={() => onSelectDate(shiftIsoDay(selectedDate, -1))}
              aria-label="Previous day"
              className="h-10 w-10 flex items-center justify-center text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-ink cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <label className="relative h-10 px-3 flex items-center gap-2 border-x border-line text-xs font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <span className="font-mono tabular-nums">{selectedDate}</span>
              <input
                type="date"
                aria-label="Jump to date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) onSelectDate(e.target.value);
                }}
                className="absolute inset-0 opacity-0 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => onSelectDate(shiftIsoDay(selectedDate, 1))}
              aria-label="Next day"
              className="h-10 w-10 flex items-center justify-center text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-ink cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isTodaySelected && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="h-10 px-4 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-ink whitespace-nowrap cursor-pointer"
            >
              Today
            </button>
          )}
        </div>
      </div>

      {/* Horizontal 7-Day Scroller */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {stripDays.map((iso) => {
          const parsed = parseISO(iso);
          const active = iso === selectedDate;
          const count = countByDay.get(iso) ?? 0;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(iso)}
              className={`min-h-[64px] rounded-xl border px-1 py-2 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-accent border-accent text-white'
                  : 'bg-surface border-line text-ink hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span className={`text-[11px] font-medium ${active ? 'text-white/80' : 'text-ink-muted'}`}>
                {format(parsed, 'EEE')}
              </span>
              <span className="font-mono tabular-nums text-base font-semibold leading-tight">
                {format(parsed, 'd')}
              </span>
              <span
                className={`text-[10px] tabular-nums leading-none ${
                  active ? 'text-white/80' : count > 0 ? 'text-accent font-medium' : 'text-transparent'
                }`}
              >
                {count > 0 ? `${count} log${count > 1 ? 's' : ''}` : '·'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Day Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-2xl p-4">
          <div className="text-xs font-medium text-ink-muted">Spent</div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-ink mt-1.5 truncate">
            {formatMoney(daySummary.expense, currency)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4">
          <div className="text-xs font-medium text-ink-muted">Received</div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-income mt-1.5 truncate">
            {formatMoney(daySummary.income, currency)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4">
          <div className="text-xs font-medium text-ink-muted">Cash withdrawn</div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-semibold text-amber-800 dark:text-amber-400 mt-1.5 truncate">
            {formatMoney(daySummary.withdrawn, currency)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4">
          <div className="text-xs font-medium text-ink-muted">Day net</div>
          <div
            className={`font-mono tabular-nums text-lg sm:text-xl font-semibold mt-1.5 truncate ${
              daySummary.net >= 0 ? 'text-income' : 'text-expense'
            }`}
          >
            {formatMoney(daySummary.net, currency, { signed: true })}
          </div>
        </div>
      </section>

      {/* Daily Ledger List */}
      <section className="bg-surface border border-line rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Entries for {format(parseISO(selectedDate), 'MMM d, yyyy')}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {dayEntries.length} {dayEntries.length === 1 ? 'transaction' : 'transactions'} logged
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onLogForDay(selectedDate, 'expense')}
              className="h-9 px-3 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Expense
            </button>
            <button
              type="button"
              onClick={() => onLogForDay(selectedDate, 'income')}
              className="h-9 px-3 rounded-lg border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-ink inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
            >
              + Income
            </button>
            <button
              type="button"
              onClick={() => onLogForDay(selectedDate, 'withdrawal')}
              className="h-9 px-3 rounded-lg border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-ink inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Banknote className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              Withdraw
            </button>
            <button
              type="button"
              onClick={() => onLogForDay(selectedDate, 'transfer')}
              className="h-9 px-3 rounded-lg border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-ink inline-flex items-center justify-center whitespace-nowrap cursor-pointer"
            >
              + Transfer
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : dayEntries.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <h3 className="font-display text-base font-semibold text-ink">
              No transactions logged for {formatDayHeading(selectedDate).toLowerCase()}
            </h3>
            <p className="text-sm text-ink-secondary mt-1.5 max-w-sm mx-auto">
              Record expenses (from bank or cash at hand), income, ATM cash withdrawals, or
              transfers for {formatDayFull(selectedDate)}.
            </p>
            <button
              type="button"
              onClick={() => onLogForDay(selectedDate, 'expense')}
              className="mt-6 h-11 px-5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log first entry
            </button>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {dayEntries.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                accountsById={accountsById}
                currency={currency}
                onClick={() => onEditTransaction(tx)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

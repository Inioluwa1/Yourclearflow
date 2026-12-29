import { useMemo, useState } from 'react';
import { eachDayOfInterval, format } from 'date-fns';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../context/ThemeContext';
import {
  exportTransactionsCsv,
  formatMoney,
  formatPercent,
  getPeriodRange,
  stepPeriodAnchor,
} from '../lib/format';
import {
  getCategoryColor,
  type BankAccount,
  type CurrencyCode,
  type Transaction,
} from '../types';
import { TransactionRow } from './TransactionRow';

interface AnalyticsPageProps {
  accounts: BankAccount[];
  transactions: Transaction[];
  currency: CurrencyCode;
  loading: boolean;
  onEditTransaction: (tx: Transaction) => void;
}

export function AnalyticsPage({
  accounts,
  transactions,
  currency,
  loading,
  onEditTransaction,
}: AnalyticsPageProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [periodMode, setPeriodMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const accountsById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const period = useMemo(
    () => getPeriodRange(anchorDate, periodMode),
    [anchorDate, periodMode],
  );

  const periodTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.date >= period.startIso && tx.date <= period.endIso,
      ),
    [transactions, period],
  );

  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfersTotal = 0;
    const catMap = new Map<string, { value: number; count: number }>();

    for (const tx of periodTransactions) {
      if (tx.type === 'income') {
        income += tx.amount;
      } else if (tx.type === 'expense') {
        const amt = tx.amount + (tx.fee || 0);
        expense += amt;
        const prev = catMap.get(tx.category) ?? { value: 0, count: 0 };
        catMap.set(tx.category, { value: prev.value + amt, count: prev.count + 1 });
      } else if (tx.type === 'transfer') {
        transfersTotal += tx.amount;
        if (tx.fee > 0) {
          expense += tx.fee;
          const prev = catMap.get('Transfer Fees') ?? { value: 0, count: 0 };
          catMap.set('Transfer Fees', { value: prev.value + tx.fee, count: prev.count + 1 });
        }
      }
    }

    const categories = Array.from(catMap.entries())
      .map(([name, info]) => ({
        name,
        value: Math.round(info.value * 100) / 100,
        count: info.count,
        color: name === 'Transfer Fees' ? '#1D4ED8' : getCategoryColor(name),
        pct: expense > 0 ? (info.value / expense) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

    return { income, expense, net: income - expense, transfersTotal, categories };
  }, [periodTransactions]);

  const cashFlowSeries = useMemo(() => {
    const days = eachDayOfInterval({ start: period.start, end: period.end });
    const byDay = new Map<string, { income: number; expense: number }>();
    for (const tx of periodTransactions) {
      const bucket = byDay.get(tx.date) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') bucket.income += tx.amount;
      else if (tx.type === 'expense') bucket.expense += tx.amount + (tx.fee || 0);
      else if (tx.type === 'transfer' && tx.fee > 0) bucket.expense += tx.fee;
      byDay.set(tx.date, bucket);
    }

    return days.map((d) => {
      const iso = format(d, 'yyyy-MM-dd');
      const data = byDay.get(iso) ?? { income: 0, expense: 0 };
      return {
        date: iso,
        label: periodMode === 'week' ? format(d, 'EEE d') : format(d, 'd'),
        income: Math.round(data.income * 100) / 100,
        expense: Math.round(data.expense * 100) / 100,
      };
    });
  }, [period, periodTransactions, periodMode]);

  const accountMovements = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; color: string; inflow: number; outflow: number; movedIn: number; movedOut: number }
    >();
    for (const acct of accounts) {
      map.set(acct.id, {
        id: acct.id,
        name: acct.name,
        color: acct.color,
        inflow: 0,
        outflow: 0,
        movedIn: 0,
        movedOut: 0,
      });
    }

    for (const tx of periodTransactions) {
      const src = map.get(tx.accountId);
      if (tx.type === 'income' && src) src.inflow += tx.amount;
      else if (tx.type === 'expense' && src) src.outflow += tx.amount + (tx.fee || 0);
      else if (tx.type === 'transfer') {
        if (src) src.movedOut += tx.amount + (tx.fee || 0);
        const dst = map.get(tx.toAccountId);
        if (dst) dst.movedIn += tx.amount;
      }
    }

    return Array.from(map.values());
  }, [accounts, periodTransactions]);

  const filteredEntries = useMemo(() => {
    if (!selectedCategory) return periodTransactions;
    if (selectedCategory === 'Transfer Fees') {
      return periodTransactions.filter((tx) => tx.type === 'transfer' && tx.fee > 0);
    }
    return periodTransactions.filter(
      (tx) => tx.type === 'expense' && tx.category === selectedCategory,
    );
  }, [periodTransactions, selectedCategory]);

  const handleExport = () => {
    exportTransactionsCsv(
      periodTransactions,
      accounts,
      `clearflow-${periodMode}-${period.startIso}.csv`,
    );
  };

  const tooltipStyle = {
    backgroundColor: isDark ? '#121A23' : '#FFFFFF',
    borderColor: isDark ? '#23303E' : '#E4E7EC',
    color: isDark ? '#F1F5F9' : '#0F172A',
    borderRadius: '10px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* Header + Controls (all uniform h-10 rounded-lg) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Spending charts
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            See what percentage of your spending went to each category and how money flowed.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 h-10 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setPeriodMode('week');
                setSelectedCategory(null);
              }}
              className={`h-8 px-3.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                periodMode === 'week'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => {
                setPeriodMode('month');
                setSelectedCategory(null);
              }}
              className={`h-8 px-3.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                periodMode === 'month'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Monthly
            </button>
          </div>

          <div className="inline-flex items-center h-10 rounded-lg bg-surface border border-line overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setAnchorDate((d) => stepPeriodAnchor(d, periodMode, -1));
                setSelectedCategory(null);
              }}
              aria-label={`Previous ${periodMode}`}
              className="h-10 w-10 flex items-center justify-center text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs font-medium text-ink whitespace-nowrap min-w-[132px] text-center border-x border-line h-10 flex items-center justify-center">
              {period.label}
            </span>
            <button
              type="button"
              onClick={() => {
                setAnchorDate((d) => stepPeriodAnchor(d, periodMode, 1));
                setSelectedCategory(null);
              }}
              aria-label={`Next ${periodMode}`}
              className="h-10 w-10 flex items-center justify-center text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {periodTransactions.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className="h-10 px-3.5 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-ink inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Period Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Total spent</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-ink mt-1.5 truncate">
            {formatMoney(stats.expense, currency)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Total income</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-income mt-1.5 truncate">
            {formatMoney(stats.income, currency)}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Net cash flow</div>
          <div
            className={`font-mono tabular-nums text-xl sm:text-2xl font-semibold mt-1.5 truncate ${
              stats.net >= 0 ? 'text-income' : 'text-expense'
            }`}
          >
            {formatMoney(stats.net, currency, { signed: true })}
          </div>
        </div>
        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Transfers & withdrawals</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-transfer mt-1.5 truncate">
            {formatMoney(stats.transfersTotal, currency)}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="grid lg:grid-cols-12 gap-6 animate-pulse">
          <div className="lg:col-span-5 h-96 bg-surface border border-line rounded-2xl" />
          <div className="lg:col-span-7 h-96 bg-surface border border-line rounded-2xl" />
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-5 bg-surface border border-line rounded-2xl p-5 sm:p-6 flex flex-col">
              <div className="mb-3">
                <h2 className="font-display text-base font-semibold text-ink">
                  Spending share by category
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Tap a category to filter entries below
                </p>
              </div>

              {stats.categories.length === 0 ? (
                <div className="flex-1 flex items-center justify-center py-12 text-center">
                  <p className="text-sm text-ink-secondary">
                    No expenses recorded for {period.label}.
                  </p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-center">
                  <div className="relative h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stats.categories}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={68}
                          outerRadius={106}
                          paddingAngle={2}
                          stroke="none"
                          onClick={(entry: { name?: string }) => {
                            if (entry?.name) {
                              setSelectedCategory((prev) =>
                                prev === entry.name ? null : entry.name ?? null,
                              );
                            }
                          }}
                        >
                          {stats.categories.map((cat) => (
                            <Cell
                              key={cat.name}
                              fill={cat.color}
                              opacity={selectedCategory && selectedCategory !== cat.name ? 0.35 : 1}
                              className="cursor-pointer outline-none"
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: unknown) => {
                            const num = Number(val);
                            return [
                              `${formatMoney(num, currency)} (${formatPercent(num, stats.expense)})`,
                              'Spent',
                            ];
                          }}
                          contentStyle={tooltipStyle}
                          itemStyle={{ color: isDark ? '#F1F5F9' : '#0F172A' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-8">
                      <span className="text-[11px] font-medium text-ink-muted">
                        {selectedCategory ? selectedCategory : 'Total spent'}
                      </span>
                      <span className="font-mono tabular-nums text-lg font-semibold text-ink mt-0.5">
                        {formatMoney(
                          selectedCategory
                            ? stats.categories.find((c) => c.name === selectedCategory)?.value ?? 0
                            : stats.expense,
                          currency,
                          { compact: true },
                        )}
                      </span>
                      {selectedCategory && (
                        <span className="font-mono tabular-nums text-xs text-accent font-medium mt-0.5">
                          {formatPercent(
                            stats.categories.find((c) => c.name === selectedCategory)?.value ?? 0,
                            stats.expense,
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </section>

            <section className="lg:col-span-7 bg-surface border border-line rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-ink">
                  Category percentages
                </h2>
                {selectedCategory && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(null)}
                    className="text-xs font-medium text-accent hover:underline cursor-pointer"
                  >
                    Clear filter
                  </button>
                )}
              </div>

              {stats.categories.length === 0 ? (
                <div className="flex-1 flex items-center justify-center p-10 text-center">
                  <p className="text-sm text-ink-secondary">
                    Log spending entries to see your ranked percentage breakdown.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {stats.categories.map((cat) => {
                    const active = selectedCategory === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setSelectedCategory(active ? null : cat.name)}
                        className={`w-full px-5 py-3.5 text-left transition-colors cursor-pointer ${
                          active ? 'bg-accent-soft' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: cat.color }}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-ink truncate">{cat.name}</span>
                            <span className="text-xs text-ink-muted shrink-0">
                              {cat.count} {cat.count === 1 ? 'entry' : 'entries'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                            <span className="text-sm font-semibold text-ink">
                              {formatPercent(cat.value, stats.expense)}
                            </span>
                            <span className="text-xs text-ink-secondary min-w-[78px] text-right">
                              {formatMoney(cat.value, currency)}
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(2, cat.pct)}%`, backgroundColor: cat.color }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Cash Flow Bar Chart */}
          <section className="bg-surface border border-line rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Income vs spending
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Daily cash flow across {period.label}
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: isDark ? '#22C55E' : '#15803D' }}
                    aria-hidden="true"
                  />
                  Income
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: isDark ? '#CBD5E1' : '#1E293B' }}
                    aria-hidden="true"
                  />
                  Spending
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cashFlowSeries} margin={{ top: 4, right: 4, left: -12, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={isDark ? '#23303E' : '#E4E7EC'}
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
                    interval={periodMode === 'month' ? 2 : 0}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: isDark ? '#94A3B8' : '#64748B', fontSize: 11 }}
                    tickFormatter={(v: number) =>
                      formatMoney(v, currency, { compact: true })
                    }
                  />
                  <Tooltip
                    formatter={(val: unknown, name: unknown) => [
                      formatMoney(Number(val), currency),
                      name === 'income' ? 'Income' : 'Spending',
                    ]}
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: isDark ? '#F1F5F9' : '#0F172A' }}
                    cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  />
                  <Bar
                    dataKey="income"
                    fill={isDark ? '#22C55E' : '#15803D'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="expense"
                    fill={isDark ? '#CBD5E1' : '#1E293B'}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Account Movement Table */}
          {accountMovements.length > 0 && (
            <section className="bg-surface border border-line rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-line">
                <h2 className="font-display text-base font-semibold text-ink">
                  Money moved across accounts
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">{period.label}</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs font-medium text-ink-muted">
                      <th className="px-5 py-3">Account</th>
                      <th className="px-5 py-3 text-right">Income in</th>
                      <th className="px-5 py-3 text-right">Spending out</th>
                      <th className="px-5 py-3 text-right">Transfers in</th>
                      <th className="px-5 py-3 text-right">Transfers out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {accountMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-5 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-medium text-ink">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: m.color }}
                              aria-hidden="true"
                            />
                            {m.name}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-income whitespace-nowrap">
                          {formatMoney(m.inflow, currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-ink whitespace-nowrap">
                          {formatMoney(m.outflow, currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-transfer whitespace-nowrap">
                          {formatMoney(m.movedIn, currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-ink-secondary whitespace-nowrap">
                          {formatMoney(m.movedOut, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Filtered Transactions */}
          {filteredEntries.length > 0 && (
            <section className="bg-surface border border-line rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-ink">
                  {selectedCategory ? `${selectedCategory} entries` : `All entries in ${period.label}`}
                </h2>
                <span className="text-xs text-ink-muted tabular-nums">
                  {filteredEntries.length} total
                </span>
              </div>
              <div className="divide-y divide-line">
                {filteredEntries.slice(0, 30).map((tx) => (
                  <TransactionRow
                    key={tx.id}
                    tx={tx}
                    accountsById={accountsById}
                    currency={currency}
                    showDate
                    onClick={() => onEditTransaction(tx)}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

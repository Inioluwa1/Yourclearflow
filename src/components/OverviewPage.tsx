import { useMemo } from 'react';
import { ArrowRight, Banknote, Plus } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useTheme } from '../context/ThemeContext';
import {
  formatMoney,
  formatPercent,
  getPeriodRange,
  todayIso,
} from '../lib/format';
import {
  getAccountTypeLabel,
  getCategoryColor,
  getDisplayAccountNumber,
  isCashAccount,
  type AppView,
  type BankAccount,
  type CurrencyCode,
  type DrawerEntryMode,
  type Transaction,
  type UserProfile,
} from '../types';
import { TransactionRow } from './TransactionRow';

interface OverviewPageProps {
  profile: UserProfile | null;
  accounts: BankAccount[];
  transactions: Transaction[];
  currency: CurrencyCode;
  loading: boolean;
  onNavigate: (view: AppView) => void;
  onLogTransaction: (date?: string, mode?: DrawerEntryMode) => void;
  onEditTransaction: (tx: Transaction) => void;
  onAddAccount: () => void;
  onDeclareBalance: (account: BankAccount) => void;
}

export function OverviewPage({
  profile,
  accounts,
  transactions,
  currency,
  loading,
  onNavigate,
  onLogTransaction,
  onEditTransaction,
  onAddAccount,
  onDeclareBalance,
}: OverviewPageProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const accountsById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const bankAccounts = useMemo(() => accounts.filter((a) => !isCashAccount(a)), [accounts]);
  const cashAccounts = useMemo(() => accounts.filter((a) => isCashAccount(a)), [accounts]);

  const bankBalance = useMemo(
    () =>
      bankAccounts
        .filter((a) => a.includeInTotal)
        .reduce((sum, a) => sum + a.balance, 0),
    [bankAccounts],
  );

  const cashAtHand = useMemo(
    () =>
      cashAccounts
        .filter((a) => a.includeInTotal)
        .reduce((sum, a) => sum + a.balance, 0),
    [cashAccounts],
  );

  const totalBalance = bankBalance + cashAtHand;

  const currentWeek = useMemo(() => getPeriodRange(new Date(), 'week'), []);
  const currentMonth = useMemo(() => getPeriodRange(new Date(), 'month'), []);

  const weekStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const catTotals = new Map<string, number>();

    for (const tx of transactions) {
      if (tx.date < currentWeek.startIso || tx.date > currentWeek.endIso) continue;
      if (tx.type === 'income') {
        income += tx.amount;
      } else if (tx.type === 'expense') {
        expense += tx.amount + (tx.fee || 0);
        catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + tx.amount + (tx.fee || 0));
      } else if (tx.type === 'transfer' && tx.fee > 0) {
        expense += tx.fee;
        catTotals.set('Transfer Fees', (catTotals.get('Transfer Fees') ?? 0) + tx.fee);
      }
    }

    const categories = Array.from(catTotals.entries())
      .map(([name, value]) => ({
        name,
        value,
        color: name === 'Transfer Fees' ? '#1D4ED8' : getCategoryColor(name),
      }))
      .sort((a, b) => b.value - a.value);

    return { income, expense, net: income - expense, categories };
  }, [transactions, currentWeek]);

  const monthExpense = useMemo(() => {
    let expense = 0;
    for (const tx of transactions) {
      if (tx.date < currentMonth.startIso || tx.date > currentMonth.endIso) continue;
      if (tx.type === 'expense') expense += tx.amount + (tx.fee || 0);
      else if (tx.type === 'transfer' && tx.fee > 0) expense += tx.fee;
    }
    return expense;
  }, [transactions, currentMonth]);

  const recent = useMemo(() => transactions.slice(0, 6), [transactions]);
  const today = todayIso();
  const budget = profile?.monthlyBudget ?? 0;
  const budgetUsedPct = budget > 0 ? Math.min(100, Math.round((monthExpense / budget) * 100)) : 0;

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-9 w-48 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-surface border border-line rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-surface border border-line rounded-2xl" />
          <div className="h-80 bg-surface border border-line rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header (Open today button removed; side-by-side buttons equal height) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Overview
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            {currentWeek.label} · {bankAccounts.length}{' '}
            {bankAccounts.length === 1 ? 'bank account' : 'bank accounts'} · {currency}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {bankAccounts.length > 0 && (
            <button
              type="button"
              onClick={() => onLogTransaction(today, 'withdrawal')}
              className="h-10 px-4 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-ink inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Banknote className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>Withdraw cash</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onLogTransaction(today, 'expense')}
            className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Log entry</span>
          </button>
        </div>
      </div>

      {/* Onboarding card if brand new user */}
      {accounts.length === 0 && (
        <section className="bg-surface border border-line rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="max-w-lg">
            <h2 className="font-display text-xl font-semibold text-ink">
              Start by declaring your bank accounts
            </h2>
            <p className="text-sm text-ink-secondary mt-2 leading-relaxed">
              Add each bank account you use with its account number and current balance. You can
              then record cash withdrawals, expenses from either your bank or cash at hand, and
              transfers across accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddAccount}
            className="h-11 px-5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Add first account
          </button>
        </section>
      )}

      {/* Top KPI Row: Total Balance | Bank Balance | Cash at Hand | Week Spending */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Total balance</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-ink mt-2 truncate">
            {formatMoney(totalBalance, currency)}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('accounts')}
            className="text-xs font-medium text-accent hover:underline mt-2 inline-flex items-center gap-1 cursor-pointer"
          >
            Manage accounts
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Bank balance</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-ink mt-2 truncate">
            {formatMoney(bankBalance, currency)}
          </div>
          <div className="text-xs text-ink-muted mt-2">
            {bankAccounts.length} {bankAccounts.length === 1 ? 'bank' : 'banks'} declared
          </div>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">Cash at hand</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-amber-800 dark:text-amber-400 mt-2 truncate">
            {formatMoney(cashAtHand, currency)}
          </div>
          <button
            type="button"
            onClick={() =>
              cashAccounts[0]
                ? onDeclareBalance(cashAccounts[0])
                : onLogTransaction(today, 'withdrawal')
            }
            className="text-xs font-medium text-accent hover:underline mt-2 inline-flex items-center gap-1 cursor-pointer"
          >
            {cashAccounts[0] ? 'Update cash' : 'Log withdrawal'}
          </button>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-ink-muted">This week spent</div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-semibold text-ink mt-2 truncate">
            {formatMoney(weekStats.expense, currency)}
          </div>
          {budget > 0 ? (
            <div className="mt-2 space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    monthExpense > budget ? 'bg-expense' : 'bg-accent'
                  }`}
                  style={{ width: `${budgetUsedPct}%` }}
                />
              </div>
              <div className="text-xs text-ink-muted tabular-nums">
                {budgetUsedPct}% of monthly target
              </div>
            </div>
          ) : (
            <div className="text-xs text-ink-muted mt-2">
              Inflow {formatMoney(weekStats.income, currency, { compact: true })}
            </div>
          )}
        </div>
      </section>

      {/* Main Split: Weekly Spending % Snapshot + Recent Entries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <section className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col h-full">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4 min-h-[60px]">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-ink leading-tight">
                Weekly spending share
              </h2>
              <p className="text-xs text-ink-muted mt-0.5 truncate">{currentWeek.label}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('charts')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All charts
            </button>
          </div>

          <div className="p-5 sm:p-6 flex-1 flex flex-col">
            {weekStats.categories.length === 0 ? (
              <div className="flex-1 py-10 flex flex-col items-center justify-center text-center">
                <p className="text-sm text-ink-secondary">
                  No expenses logged for this week yet.
                </p>
                <button
                  type="button"
                  onClick={() => onLogTransaction(today, 'expense')}
                  className="mt-4 h-10 px-4 rounded-lg border border-line text-xs font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                >
                  Log first expense
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between gap-4">
                <div className="h-[200px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={weekStats.categories}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={86}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {weekStats.categories.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: unknown) => {
                          const num = Number(val);
                          return [
                            `${formatMoney(num, currency)} (${formatPercent(num, weekStats.expense)})`,
                            'Spent',
                          ];
                        }}
                        contentStyle={{
                          backgroundColor: isDark ? '#121A23' : '#FFFFFF',
                          borderColor: isDark ? '#23303E' : '#E4E7EC',
                          color: isDark ? '#F1F5F9' : '#0F172A',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: isDark ? '#F1F5F9' : '#0F172A' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="divide-y divide-line">
                  {weekStats.categories.slice(0, 5).map((cat) => (
                    <div
                      key={cat.name}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="text-ink truncate">{cat.name}</span>
                      </div>
                      <div className="font-mono tabular-nums text-xs text-ink-secondary shrink-0">
                        {formatPercent(cat.value, weekStats.expense)} ·{' '}
                        {formatMoney(cat.value, currency)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Recent Activity */}
        <section className="bg-surface border border-line rounded-2xl overflow-hidden flex flex-col h-full">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4 min-h-[60px]">
            <h2 className="font-display text-base font-semibold text-ink leading-tight">
              Recent activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('daily')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View daily log
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="flex-1 p-10 flex flex-col items-center justify-center text-center">
              <p className="text-sm text-ink-secondary max-w-sm">
                Transactions you log will appear here and roll up into your daily pages and charts.
              </p>
              <button
                type="button"
                onClick={() => onLogTransaction(today, 'expense')}
                className="mt-4 h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer transition-colors"
              >
                Log transaction
              </button>
            </div>
          ) : (
            <div className="flex-1 divide-y divide-line">
              {recent.map((tx) => (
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
          )}
        </section>
      </div>

      {/* Declared Balances Strip */}
      {accounts.length > 0 && (
        <section className="bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Bank accounts & cash at hand
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="text-xs font-medium text-accent hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage all
            </button>
          </div>
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-px bg-line">
            {accounts.map((acct) => {
              const numLabel = getDisplayAccountNumber(acct);
              const basisClass =
                accounts.length === 4
                  ? 'sm:basis-[calc(50%-1px)]'
                  : 'sm:basis-[calc(50%-1px)] lg:basis-[calc(33.333%-1px)]';
              return (
                <button
                  key={acct.id}
                  type="button"
                  onClick={() => onDeclareBalance(acct)}
                  className={`w-full sm:w-auto sm:grow ${basisClass} min-w-0 bg-surface px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer flex items-center justify-between gap-4`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: acct.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-ink truncate">{acct.name}</span>
                    </div>
                    <div className="text-xs text-ink-muted truncate mt-1">
                      {acct.institution ? `${acct.institution} · ` : ''}
                      {getAccountTypeLabel(acct.accountType)}
                    </div>
                    {numLabel && (
                      <div className="font-mono tabular-nums text-[11px] text-ink-secondary truncate mt-0.5">
                        {numLabel}
                      </div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono tabular-nums text-sm font-semibold text-ink">
                      {formatMoney(acct.balance, currency)}
                    </div>
                    <div className="text-[11px] text-accent mt-0.5">Update</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

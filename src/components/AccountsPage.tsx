import { useMemo, useState } from 'react';
import { Banknote, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatMoney, formatPercent } from '../lib/format';
import {
  getAccountTypeLabel,
  getDisplayAccountNumber,
  isCashAccount,
  type BalanceSnapshot,
  type BankAccount,
  type CurrencyCode,
  type Transaction,
} from '../types';

interface AccountsPageProps {
  accounts: BankAccount[];
  transactions: Transaction[];
  snapshots: BalanceSnapshot[];
  currency: CurrencyCode;
  loading: boolean;
  onAddAccount: () => void;
  onAddCashAccount: () => void;
  onWithdrawCash: () => void;
  onEditAccount: (account: BankAccount) => void;
  onDeclareBalance: (account: BankAccount) => void;
  onDeleteAccount: (account: BankAccount) => Promise<void>;
}

export function AccountsPage({
  accounts,
  transactions,
  snapshots,
  currency,
  loading,
  onAddAccount,
  onAddCashAccount,
  onWithdrawCash,
  onEditAccount,
  onDeclareBalance,
  onDeleteAccount,
}: AccountsPageProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const bankAccounts = useMemo(() => accounts.filter((a) => !isCashAccount(a)), [accounts]);
  const cashAccounts = useMemo(() => accounts.filter((a) => isCashAccount(a)), [accounts]);

  const totalBankBalance = useMemo(
    () =>
      bankAccounts
        .filter((a) => a.includeInTotal)
        .reduce((sum, a) => sum + a.balance, 0),
    [bankAccounts],
  );

  const totalCashBalance = useMemo(
    () =>
      cashAccounts
        .filter((a) => a.includeInTotal)
        .reduce((sum, a) => sum + a.balance, 0),
    [cashAccounts],
  );

  const totalIncluded = totalBankBalance + totalCashBalance;

  const positiveTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.includeInTotal && a.balance > 0)
        .reduce((sum, a) => sum + a.balance, 0),
    [accounts],
  );

  const txCountByAccount = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      map.set(tx.accountId, (map.get(tx.accountId) ?? 0) + 1);
      if (tx.toAccountId) {
        map.set(tx.toAccountId, (map.get(tx.toAccountId) ?? 0) + 1);
      }
    }
    return map;
  }, [transactions]);

  const handleDelete = async (account: BankAccount) => {
    setBusyId(account.id);
    try {
      await onDeleteAccount(account);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Bank accounts & cash
          </h1>
          <p className="text-sm text-ink-secondary mt-1">
            Declare every bank account and your cash at hand balance, then update them anytime.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {bankAccounts.length > 0 && (
            <button
              type="button"
              onClick={onWithdrawCash}
              className="h-10 px-4 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-ink inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Banknote className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>Cash withdrawal</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddAccount}
            className="h-10 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add bank account</span>
          </button>
        </div>
      </div>

      {/* Summary Columns: Combined Total | Bank Balance | Cash at Hand */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-surface border border-line rounded-2xl p-5">
          <div className="text-xs font-medium text-ink-muted">Combined total</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1.5 truncate">
            {formatMoney(totalIncluded, currency)}
          </div>
          <div className="text-xs text-ink-muted mt-1.5">
            {accounts.filter((a) => a.includeInTotal).length}{' '}
            {accounts.filter((a) => a.includeInTotal).length === 1 ? 'included balance' : 'included balances'}
          </div>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-5">
          <div className="text-xs font-medium text-ink-muted">Bank balances</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1.5 truncate">
            {formatMoney(totalBankBalance, currency)}
          </div>
          <div className="text-xs text-ink-muted mt-1.5">
            Across {bankAccounts.length} {bankAccounts.length === 1 ? 'bank account' : 'bank accounts'}
          </div>
        </div>

        <div className="bg-surface border border-line rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-ink-muted">Cash at hand</div>
            <div className="font-mono tabular-nums text-2xl font-semibold text-amber-800 dark:text-amber-400 mt-1.5 truncate">
              {formatMoney(totalCashBalance, currency)}
            </div>
          </div>
          <div className="mt-1.5 flex items-center gap-3 text-xs">
            {cashAccounts.length > 0 ? (
              <button
                type="button"
                onClick={() => onDeclareBalance(cashAccounts[0])}
                className="font-medium text-accent hover:underline cursor-pointer"
              >
                Update cash balance
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddCashAccount}
                className="font-medium text-accent hover:underline cursor-pointer"
              >
                Declare cash at hand
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Allocation Bar */}
      {positiveTotal > 0 && (
        <section className="bg-surface border border-line rounded-2xl p-5">
          <div className="text-xs font-medium text-ink-muted mb-3">Balance distribution</div>
          <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800 gap-0.5">
            {accounts
              .filter((a) => a.includeInTotal && a.balance > 0)
              .map((acct) => (
                <div
                  key={acct.id}
                  title={`${acct.name}: ${formatPercent(acct.balance, positiveTotal)}`}
                  style={{
                    width: `${(acct.balance / positiveTotal) * 100}%`,
                    backgroundColor: acct.color,
                  }}
                  className="h-full min-w-[4px]"
                />
              ))}
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-secondary mt-3">
            {accounts
              .filter((a) => a.includeInTotal && a.balance > 0)
              .map((acct) => (
                <span key={acct.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: acct.color }}
                    aria-hidden="true"
                  />
                  <span>{acct.name}</span>
                  <span className="font-mono tabular-nums text-ink-muted">
                    {formatPercent(acct.balance, positiveTotal)}
                  </span>
                </span>
              ))}
          </div>
        </section>
      )}

      {/* Accounts List */}
      {loading ? (
        <div className="grid sm:grid-cols-2 gap-4 animate-pulse">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-surface border border-line" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <section className="bg-surface border border-line rounded-2xl px-6 py-12 text-center">
          <h2 className="font-display text-lg font-semibold text-ink">
            No accounts declared yet
          </h2>
          <p className="text-sm text-ink-secondary mt-2 max-w-md mx-auto leading-relaxed">
            Add your bank accounts (with their account numbers) or declare your cash at hand to
            track balances and withdrawals accurately.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onAddAccount}
              className="h-11 px-5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add bank account
            </button>
            <button
              type="button"
              onClick={onAddCashAccount}
              className="h-11 px-5 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-ink text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Banknote className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              Set cash at hand
            </button>
          </div>
        </section>
      ) : (
        <section className="grid sm:grid-cols-2 gap-4">
          {accounts.map((acct) => {
            const linkedCount = txCountByAccount.get(acct.id) ?? 0;
            const isConfirming = confirmDeleteId === acct.id;
            const acctNumLabel = getDisplayAccountNumber(acct);

            return (
              <div
                key={acct.id}
                className="bg-surface border border-line rounded-2xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: acct.color }}
                        aria-hidden="true"
                      />
                      <h2 className="font-display text-base font-semibold text-ink truncate">
                        {acct.name}
                      </h2>
                    </div>
                    <div className="text-xs text-ink-muted mt-1 truncate">
                      {acct.institution ? `${acct.institution} · ` : ''}
                      {getAccountTypeLabel(acct.accountType)}
                      {!acct.includeInTotal ? ' · Excluded from total' : ''}
                    </div>
                    {acctNumLabel && (
                      <div className="font-mono tabular-nums text-xs text-ink-secondary mt-1 truncate">
                        {acctNumLabel}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditAccount(acct)}
                      aria-label={`Edit ${acct.name}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(isConfirming ? null : acct.id)}
                      aria-label={`Delete ${acct.name}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-ink-muted hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-expense cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-ink-muted">Current balance</div>
                  <div className="font-mono tabular-nums text-2xl font-semibold text-ink mt-1">
                    {formatMoney(acct.balance, currency)}
                  </div>
                  {acct.notes && (
                    <p className="text-xs text-ink-secondary mt-1.5 line-clamp-2">{acct.notes}</p>
                  )}
                </div>

                {isConfirming ? (
                  <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-red-900 dark:text-red-200">
                      Remove account?{linkedCount > 0 ? ` (${linkedCount} logs kept)` : ''}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-9 px-3 rounded-lg border border-line bg-surface text-xs font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busyId === acct.id}
                        onClick={() => handleDelete(acct)}
                        className="h-9 px-3 rounded-lg bg-expense text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-line flex items-center justify-between gap-3">
                    <span className="text-xs text-ink-muted tabular-nums">
                      {linkedCount} {linkedCount === 1 ? 'logged entry' : 'logged entries'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeclareBalance(acct)}
                      className="h-9 px-3.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-ink whitespace-nowrap cursor-pointer transition-colors"
                    >
                      Update balance
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Balance Declaration History */}
      {snapshots.length > 0 && (
        <section className="bg-surface border border-line rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h2 className="font-display text-base font-semibold text-ink">
              Recent balance declarations
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Audit trail of manual balance checks and opening balances
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-medium text-ink-muted">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3">Note</th>
                  <th className="px-5 py-3 text-right">Previous</th>
                  <th className="px-5 py-3 text-right">Declared</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {snapshots.slice(0, 12).map((snap) => (
                  <tr key={snap.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3 font-mono tabular-nums text-xs text-ink-secondary whitespace-nowrap">
                      {snap.date}
                    </td>
                    <td className="px-5 py-3 text-ink font-medium whitespace-nowrap">
                      {snap.accountName}
                    </td>
                    <td className="px-5 py-3 text-ink-secondary truncate max-w-[220px]">
                      {snap.note}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-right text-ink-muted whitespace-nowrap">
                      {formatMoney(snap.previousBalance, currency)}
                    </td>
                    <td className="px-5 py-3 font-mono tabular-nums text-right font-medium text-ink whitespace-nowrap">
                      {formatMoney(snap.newBalance, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

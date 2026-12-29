import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Banknote } from 'lucide-react';
import { formatMoney } from '../lib/format';
import {
  CASH_WITHDRAWAL_CATEGORY,
  isCashAccount,
  type BankAccount,
  type CurrencyCode,
  type Transaction,
} from '../types';

interface TransactionRowProps {
  tx: Transaction;
  accountsById: Map<string, BankAccount>;
  currency: CurrencyCode;
  showDate?: boolean;
  onClick: () => void;
}

export function TransactionRow({
  tx,
  accountsById,
  currency,
  showDate = false,
  onClick,
}: TransactionRowProps) {
  const fromAcct = accountsById.get(tx.accountId);
  const toAcct = tx.toAccountId ? accountsById.get(tx.toAccountId) : undefined;
  const fromName = fromAcct?.name ?? 'Removed account';
  const toName = toAcct?.name ?? 'Removed account';
  const isWithdrawal = tx.type === 'transfer' && tx.category === CASH_WITHDRAWAL_CATEGORY;
  const fromIsCash = fromAcct ? isCashAccount(fromAcct) : false;

  const isExpense = tx.type === 'expense';
  const isIncome = tx.type === 'income';
  const signedAmount = isExpense ? -tx.amount : isIncome ? tx.amount : tx.amount;

  const metaParts: string[] = [];
  if (isWithdrawal) {
    metaParts.push('Cash withdrawal');
    metaParts.push(`${fromName} → ${toName}`);
    if (tx.fee > 0) metaParts.push(`Fee ${formatMoney(tx.fee, currency)}`);
  } else if (tx.type === 'transfer') {
    metaParts.push(`${fromName} → ${toName}`);
    if (tx.fee > 0) metaParts.push(`Fee ${formatMoney(tx.fee, currency)}`);
  } else {
    metaParts.push(tx.category);
    metaParts.push(fromIsCash ? 'Cash at hand' : fromName);
  }
  if (showDate) {
    metaParts.push(tx.date);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[60px] px-4 py-3 flex items-center gap-3.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
    >
      <div
        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
          isWithdrawal
            ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-400'
            : isIncome
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-income'
              : isExpense
                ? 'bg-red-50 dark:bg-red-950/50 text-expense'
                : 'bg-blue-50 dark:bg-blue-950/50 text-transfer'
        }`}
      >
        {isWithdrawal && <Banknote className="w-4 h-4" />}
        {!isWithdrawal && isIncome && <ArrowDownLeft className="w-4 h-4" />}
        {!isWithdrawal && isExpense && <ArrowUpRight className="w-4 h-4" />}
        {!isWithdrawal && tx.type === 'transfer' && <ArrowLeftRight className="w-4 h-4" />}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-ink truncate">{tx.title}</div>
        <div className="text-xs text-ink-muted truncate mt-0.5">{metaParts.join(' · ')}</div>
      </div>

      <div className="text-right shrink-0">
        <div
          className={`font-mono tabular-nums text-sm font-medium ${
            isWithdrawal
              ? 'text-amber-800 dark:text-amber-400'
              : isIncome
                ? 'text-income'
                : isExpense
                  ? 'text-ink'
                  : 'text-transfer'
          }`}
        >
          {tx.type === 'transfer'
            ? formatMoney(tx.amount, currency)
            : formatMoney(signedAmount, currency, { signed: true })}
        </div>
        {!tx.appliedToBalance && (
          <div className="text-[11px] text-ink-muted mt-0.5">Log only</div>
        )}
      </div>
    </button>
  );
}

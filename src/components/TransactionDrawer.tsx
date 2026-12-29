import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Landmark,
  Trash2,
  X,
} from 'lucide-react';
import {
  CASH_WITHDRAWAL_CATEGORY,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  INCOME_CATEGORIES,
  isCashAccount,
  type BankAccount,
  type CurrencyCode,
  type DrawerEntryMode,
  type Transaction,
} from '../types';
import { formatMoney, todayIso } from '../lib/format';
import { suggestCategoryFromDescription } from '../lib/categoryMatcher';
import { AUTO_CASH_ACCOUNT_ID, type TransactionInput } from '../lib/ledgerService';

interface TransactionDrawerProps {
  open: boolean;
  onClose: () => void;
  accounts: BankAccount[];
  currency: CurrencyCode;
  defaultDate?: string;
  defaultMode?: DrawerEntryMode;
  editingTransaction?: Transaction | null;
  onSave: (input: TransactionInput, existing: Transaction | null) => Promise<void>;
  onDelete?: (tx: Transaction) => Promise<void>;
  onOpenAddAccount: () => void;
}

export function TransactionDrawer({
  open,
  onClose,
  accounts,
  currency,
  defaultDate,
  defaultMode = 'expense',
  editingTransaction,
  onSave,
  onDelete,
  onOpenAddAccount,
}: TransactionDrawerProps) {
  const bankAccounts = useMemo(() => accounts.filter((a) => !isCashAccount(a)), [accounts]);
  const cashAccounts = useMemo(() => accounts.filter((a) => isCashAccount(a)), [accounts]);
  const primaryCashAccount = cashAccounts[0] ?? null;

  const [mode, setMode] = useState<DrawerEntryMode>(defaultMode);
  const [fundingSource, setFundingSource] = useState<'bank' | 'cash'>('bank');
  const [amount, setAmount] = useState('');
  const [fee, setFee] = useState('');
  const [date, setDate] = useState(defaultDate || todayIso());
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].name);
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [categorySuggested, setCategorySuggested] = useState(false);
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [note, setNote] = useState('');
  const [applyToBalance, setApplyToBalance] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cashBalanceTotal = useMemo(
    () => cashAccounts.reduce((sum, a) => sum + a.balance, 0),
    [cashAccounts],
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setCategorySuggested(false);

    if (editingTransaction) {
      const isWithdrawal =
        editingTransaction.type === 'transfer' &&
        editingTransaction.category === CASH_WITHDRAWAL_CATEGORY;
      const sourceAccount = accounts.find((a) => a.id === editingTransaction.accountId);
      const sourceIsCash = sourceAccount ? isCashAccount(sourceAccount) : false;

      if (isWithdrawal) {
        setMode('withdrawal');
        setFundingSource('bank');
        setAccountId(editingTransaction.accountId);
        setToAccountId(editingTransaction.toAccountId);
      } else {
        setMode(editingTransaction.type);
        setFundingSource(sourceIsCash ? 'cash' : 'bank');
        setAccountId(editingTransaction.accountId);
        setToAccountId(editingTransaction.toAccountId);
      }

      setAmount(String(editingTransaction.amount));
      setFee(editingTransaction.fee ? String(editingTransaction.fee) : '');
      setDate(editingTransaction.date);
      setTitle(editingTransaction.title);
      setCategory(editingTransaction.category);
      setCategoryManuallySet(true);
      setNote(editingTransaction.note);
      setApplyToBalance(editingTransaction.appliedToBalance);
    } else {
      setMode(defaultMode);
      setFundingSource(bankAccounts.length === 0 && cashAccounts.length > 0 ? 'cash' : 'bank');
      setAmount('');
      setFee('');
      setDate(defaultDate || todayIso());
      setTitle('');
      setCategory(
        defaultMode === 'income'
          ? INCOME_CATEGORIES[0].name
          : defaultMode === 'withdrawal'
            ? CASH_WITHDRAWAL_CATEGORY
            : defaultMode === 'transfer'
              ? 'Account Transfer'
              : EXPENSE_CATEGORIES[0].name,
      );
      setCategoryManuallySet(false);
      setAccountId(bankAccounts[0]?.id ?? cashAccounts[0]?.id ?? '');
      setToAccountId(
        defaultMode === 'withdrawal'
          ? primaryCashAccount?.id ?? AUTO_CASH_ACCOUNT_ID
          : accounts[1]?.id ?? '',
      );
      setNote('');
      setApplyToBalance(true);
    }
  }, [open, editingTransaction, defaultDate, defaultMode, accounts, bankAccounts, cashAccounts, primaryCashAccount]);

  // Smart category prefill based on description (only if user hasn't manually overridden it)
  const handleTitleChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if ((mode === 'expense' || mode === 'income') && !categoryManuallySet) {
      const suggestion = suggestCategoryFromDescription(nextTitle, mode);
      if (suggestion) {
        setCategory(suggestion);
        setCategorySuggested(true);
      } else {
        setCategorySuggested(false);
      }
    }
  };

  if (!open) return null;

  const handleModeChange = (next: DrawerEntryMode) => {
    setMode(next);
    setError(null);
    setCategorySuggested(false);
    if (next === 'expense') {
      const suggestion = !categoryManuallySet ? suggestCategoryFromDescription(title, 'expense') : null;
      if (suggestion) {
        setCategory(suggestion);
        setCategorySuggested(true);
      } else if (!EXPENSE_CATEGORIES.some((c) => c.name === category)) {
        setCategory(EXPENSE_CATEGORIES[0].name);
      }
      if (fundingSource === 'bank' && !bankAccounts.some((a) => a.id === accountId)) {
        setAccountId(bankAccounts[0]?.id ?? '');
      }
    } else if (next === 'income') {
      const suggestion = !categoryManuallySet ? suggestCategoryFromDescription(title, 'income') : null;
      if (suggestion) {
        setCategory(suggestion);
        setCategorySuggested(true);
      } else if (!INCOME_CATEGORIES.some((c) => c.name === category)) {
        setCategory(INCOME_CATEGORIES[0].name);
      }
      if (fundingSource === 'bank' && !bankAccounts.some((a) => a.id === accountId)) {
        setAccountId(bankAccounts[0]?.id ?? '');
      }
    } else if (next === 'withdrawal') {
      setCategory(CASH_WITHDRAWAL_CATEGORY);
      setFundingSource('bank');
      setAccountId(bankAccounts[0]?.id ?? '');
      setToAccountId(primaryCashAccount?.id ?? AUTO_CASH_ACCOUNT_ID);
    } else if (next === 'transfer') {
      setCategory('Account Transfer');
      const startAcct = bankAccounts[0]?.id ?? accounts[0]?.id ?? '';
      setAccountId(startAcct);
      const alternate = accounts.find((a) => a.id !== startAcct);
      setToAccountId(alternate?.id ?? '');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    const parsedFee = fee.trim() ? Number(fee) : 0;

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    if (!Number.isFinite(parsedFee) || parsedFee < 0) {
      setError('Fee cannot be negative.');
      return;
    }

    let resolvedType: 'expense' | 'income' | 'transfer' =
      mode === 'withdrawal' ? 'transfer' : mode;
    let resolvedAccountId = accountId;
    let resolvedToAccountId = '';
    let resolvedCategory = category;

    if (mode === 'expense' || mode === 'income') {
      if (fundingSource === 'cash') {
        resolvedAccountId = primaryCashAccount?.id ?? AUTO_CASH_ACCOUNT_ID;
      } else if (!resolvedAccountId) {
        setError('Select a bank account first.');
        return;
      }
    } else if (mode === 'withdrawal') {
      if (!resolvedAccountId || !bankAccounts.some((a) => a.id === resolvedAccountId)) {
        setError('Select which bank account you withdrew cash from.');
        return;
      }
      resolvedType = 'transfer';
      resolvedToAccountId = primaryCashAccount?.id ?? AUTO_CASH_ACCOUNT_ID;
      resolvedCategory = CASH_WITHDRAWAL_CATEGORY;
    } else if (mode === 'transfer') {
      if (!resolvedAccountId) {
        setError('Select a source account.');
        return;
      }
      if (!toAccountId) {
        setError('Select a destination account for this transfer.');
        return;
      }
      if (toAccountId === resolvedAccountId) {
        setError('Choose two different accounts for a transfer.');
        return;
      }
      resolvedToAccountId = toAccountId;
      resolvedCategory = 'Account Transfer';
    }

    const cleanTitle =
      title.trim() ||
      (mode === 'withdrawal'
        ? 'ATM / Cash withdrawal'
        : mode === 'transfer'
          ? 'Transfer between accounts'
          : resolvedCategory);

    setBusy(true);
    try {
      await onSave(
        {
          type: resolvedType,
          amount: parsedAmount,
          fee: parsedFee,
          date,
          title: cleanTitle.slice(0, FIELD_LIMITS.txTitleMax),
          category: resolvedCategory,
          accountId: resolvedAccountId,
          toAccountId: resolvedToAccountId,
          note: note.trim().slice(0, FIELD_LIMITS.txNoteMax),
          applyToBalance,
        },
        editingTransaction ?? null,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTransaction || !onDelete) return;
    setBusy(true);
    setError(null);
    try {
      await onDelete(editingTransaction);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete entry.');
    } finally {
      setBusy(false);
    }
  };

  const categories = mode === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const needsBankForWithdrawal = mode === 'withdrawal' && bankAccounts.length === 0;
  const needsSecondAccountForTransfer = mode === 'transfer' && accounts.length < 2;
  const bankPickerMissing =
    (mode === 'expense' || mode === 'income') &&
    fundingSource === 'bank' &&
    bankAccounts.length === 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center md:justify-end">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-drawer-title"
        className="relative w-full md:w-[480px] max-h-[92vh] md:h-full md:max-h-full bg-surface rounded-t-3xl md:rounded-none flex flex-col border-t md:border-t-0 md:border-l border-line overflow-hidden"
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4 shrink-0">
          <h2 id="tx-drawer-title" className="font-display text-lg font-semibold text-ink">
            {editingTransaction ? 'Edit transaction' : 'Log transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-ink cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* 4-way entry mode segmented control */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              {(
                [
                  { id: 'expense', label: 'Expense', icon: ArrowUpRight },
                  { id: 'income', label: 'Income', icon: ArrowDownLeft },
                  { id: 'withdrawal', label: 'Withdraw', icon: Banknote },
                  { id: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleModeChange(item.id)}
                    className={`h-10 px-1 rounded-lg text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? item.id === 'expense'
                          ? 'bg-surface text-expense shadow-sm'
                          : item.id === 'income'
                            ? 'bg-surface text-income shadow-sm'
                            : item.id === 'withdrawal'
                              ? 'bg-surface text-amber-700 dark:text-amber-400 shadow-sm'
                              : 'bg-surface text-transfer shadow-sm'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            {needsBankForWithdrawal && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                Add a bank account first to record a cash withdrawal.{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddAccount();
                  }}
                  className="font-semibold underline cursor-pointer"
                >
                  Add bank account
                </button>
              </div>
            )}

            {needsSecondAccountForTransfer && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                Add at least two accounts to record transfers between them.{' '}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddAccount();
                  }}
                  className="font-semibold underline cursor-pointer"
                >
                  Add account
                </button>
              </div>
            )}

            {/* Amount + Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tx-amount" className="block text-sm font-medium text-ink mb-1.5">
                  Amount ({currency})
                </label>
                <input
                  id="tx-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line font-mono tabular-nums text-base text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
              <div>
                <label htmlFor="tx-date" className="block text-sm font-medium text-ink mb-1.5">
                  Date
                </label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            </div>

            {/* Description placed BEFORE Category so category auto-prefills naturally */}
            <div>
              <label htmlFor="tx-title" className="block text-sm font-medium text-ink mb-1.5">
                {mode === 'withdrawal'
                  ? 'Withdrawal note'
                  : mode === 'transfer'
                    ? 'Transfer description'
                    : 'Description'}
              </label>
              <input
                id="tx-title"
                type="text"
                maxLength={FIELD_LIMITS.txTitleMax}
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder={
                  mode === 'expense'
                    ? fundingSource === 'cash'
                      ? 'e.g., Bus fare, Lunch stall'
                      : 'e.g., Grocery run, Uber, Rent'
                    : mode === 'income'
                      ? 'e.g., Monthly salary, Client invoice'
                      : mode === 'withdrawal'
                        ? 'e.g., ATM withdrawal, POS cash'
                        : 'e.g., Move to savings'
                }
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            {/* Category selector (Expense & Income) with auto-prefill notice */}
            {(mode === 'expense' || mode === 'income') && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="tx-category" className="block text-sm font-medium text-ink">
                    Category
                  </label>
                  {categorySuggested && !categoryManuallySet && (
                    <span className="text-xs text-accent">Suggested from description</span>
                  )}
                </div>
                <select
                  id="tx-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setCategoryManuallySet(true);
                    setCategorySuggested(false);
                  }}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                >
                  {categories.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Expense / Income funding source: Bank balance vs Cash at hand */}
            {(mode === 'expense' || mode === 'income') && (
              <div className="space-y-3">
                <span className="block text-sm font-medium text-ink">
                  {mode === 'expense' ? 'Paid from' : 'Received into'}
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setFundingSource('bank');
                      if (!bankAccounts.some((a) => a.id === accountId)) {
                        setAccountId(bankAccounts[0]?.id ?? '');
                      }
                    }}
                    className={`h-11 px-3 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      fundingSource === 'bank'
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-line bg-surface text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Landmark className="w-4 h-4 shrink-0" />
                    <span>Bank balance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFundingSource('cash')}
                    className={`h-11 px-3 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      fundingSource === 'cash'
                        ? 'border-amber-700 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300'
                        : 'border-line bg-surface text-ink-secondary hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Banknote className="w-4 h-4 shrink-0" />
                    <span>Cash at hand</span>
                  </button>
                </div>

                {fundingSource === 'bank' ? (
                  bankPickerMissing ? (
                    <div className="rounded-lg border border-line bg-slate-50 dark:bg-slate-800/50 px-4 py-3 text-sm text-ink-secondary">
                      No bank accounts added yet.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAddAccount();
                        }}
                        className="font-medium text-accent underline cursor-pointer"
                      >
                        Add a bank account
                      </button>{' '}
                      or switch to Cash at hand.
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="tx-bank" className="block text-xs font-medium text-ink-muted mb-1.5">
                        {bankAccounts.length > 1 ? 'Select which bank account' : 'Bank account'}
                      </label>
                      <select
                        id="tx-bank"
                        value={accountId}
                        onChange={(e) => setAccountId(e.target.value)}
                        required
                        className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                      >
                        {bankAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.name}
                            {acc.institution ? ` (${acc.institution})` : ''} —{' '}
                            {formatMoney(acc.balance, currency, { compact: true })}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-amber-900 dark:text-amber-200">
                        Cash at hand balance
                      </div>
                      <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                        {primaryCashAccount
                          ? `Will ${mode === 'expense' ? 'deduct from' : 'add to'} ${primaryCashAccount.name}`
                          : 'Creates your Cash at Hand balance automatically'}
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-sm font-semibold text-amber-950 dark:text-amber-200 shrink-0">
                      {formatMoney(cashBalanceTotal, currency)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Cash withdrawal controls */}
            {mode === 'withdrawal' && bankAccounts.length > 0 && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="tx-withdraw-bank" className="block text-sm font-medium text-ink mb-1.5">
                    Withdrawn from bank
                  </label>
                  <select
                    id="tx-withdraw-bank"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                    className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  >
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                        {acc.institution ? ` (${acc.institution})` : ''} —{' '}
                        {formatMoney(acc.balance, currency, { compact: true })}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-amber-900 dark:text-amber-200">
                      Added to Cash at hand
                    </div>
                    <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                      Not counted as spending until you log cash expenses
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-amber-950 dark:text-amber-200 shrink-0">
                    {formatMoney(cashBalanceTotal, currency)}
                  </div>
                </div>
              </div>
            )}

            {/* Transfer account selectors */}
            {mode === 'transfer' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tx-account" className="block text-sm font-medium text-ink mb-1.5">
                    From account
                  </label>
                  <select
                    id="tx-account"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    required
                    className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({formatMoney(acc.balance, currency, { compact: true })})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="tx-to-account"
                    className="block text-sm font-medium text-ink mb-1.5"
                  >
                    To account
                  </label>
                  <select
                    id="tx-to-account"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    required
                    className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  >
                    <option value="">Choose account...</option>
                    {accounts
                      .filter((acc) => acc.id !== accountId)
                      .map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({formatMoney(acc.balance, currency, { compact: true })})
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {/* Fee for transfers & withdrawals */}
            {(mode === 'transfer' || mode === 'withdrawal') && (
              <div>
                <label htmlFor="tx-fee" className="block text-sm font-medium text-ink mb-1.5">
                  {mode === 'withdrawal' ? 'ATM / withdrawal fee (optional)' : 'Transfer fee (optional)'}
                </label>
                <input
                  id="tx-fee"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line font-mono tabular-nums text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            )}

            {/* Note */}
            <div>
              <label htmlFor="tx-note" className="block text-sm font-medium text-ink mb-1.5">
                Notes (optional)
              </label>
              <textarea
                id="tx-note"
                rows={2}
                maxLength={FIELD_LIMITS.txNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Receipt details, context, or reference..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent resize-none"
              />
            </div>

            {/* Balance sync toggle */}
            <label className="flex items-start gap-3 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={applyToBalance}
                onChange={(e) => setApplyToBalance(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-accent focus:ring-accent"
              />
              <span className="text-sm text-ink-secondary leading-snug">
                Automatically adjust{' '}
                {mode === 'withdrawal'
                  ? 'bank and cash at hand balances'
                  : mode === 'transfer'
                    ? 'both account balances'
                    : fundingSource === 'cash'
                      ? 'cash at hand balance'
                      : 'selected bank account balance'}
              </span>
            </label>

            {editingTransaction && onDelete && !confirmDelete && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={busy}
                  className="inline-flex items-center gap-2 text-xs font-medium text-expense hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete this transaction
                </button>
              </div>
            )}
          </div>

          {/* Generously padded footer with equal-width, equal-height Cancel & Save buttons */}
          <div className="px-6 pt-5 pb-sheet-safe border-t border-line bg-surface shrink-0 space-y-3">
            {editingTransaction && onDelete && confirmDelete && (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-2.5">
                <span className="text-xs font-medium text-red-900 dark:text-red-200">
                  Delete this entry?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-9 px-3 rounded-lg border border-line bg-surface text-xs font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={busy}
                    className="h-9 px-3 rounded-lg bg-expense text-white text-xs font-medium cursor-pointer disabled:opacity-60"
                  >
                    Confirm
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  busy ||
                  needsBankForWithdrawal ||
                  needsSecondAccountForTransfer ||
                  bankPickerMissing
                }
                className="h-11 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {busy
                  ? 'Saving...'
                  : editingTransaction
                    ? 'Save changes'
                    : mode === 'withdrawal'
                      ? 'Save withdrawal'
                      : 'Save transaction'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

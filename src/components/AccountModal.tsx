import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  ACCOUNT_COLORS,
  ACCOUNT_TYPES,
  CASH_HAND_ACCOUNT_NUMBER,
  FIELD_LIMITS,
  type AccountType,
  type BankAccount,
  type CurrencyCode,
} from '../types';
import { formatMoney } from '../lib/format';
import type { AccountInput } from '../lib/ledgerService';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  currency: CurrencyCode;
  editingAccount?: BankAccount | null;
  defaultType?: AccountType;
  onSave: (input: AccountInput, existing: BankAccount | null) => Promise<void>;
}

export function AccountModal({
  open,
  onClose,
  currency,
  editingAccount,
  defaultType = 'checking',
  onSave,
}: AccountModalProps) {
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [accountType, setAccountType] = useState<AccountType>(defaultType);
  const [balance, setBalance] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [color, setColor] = useState(ACCOUNT_COLORS[0]);
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingAccount) {
      setName(editingAccount.name);
      setInstitution(editingAccount.institution);
      setAccountType(editingAccount.accountType);
      setBalance(String(editingAccount.balance));
      setAccountNumber(
        editingAccount.accountNumber && editingAccount.accountNumber !== CASH_HAND_ACCOUNT_NUMBER
          ? editingAccount.accountNumber
          : '',
      );
      setColor(editingAccount.color);
      setIncludeInTotal(editingAccount.includeInTotal);
      setNotes(editingAccount.notes);
    } else {
      setName(defaultType === 'cash' ? 'Cash at Hand' : '');
      setInstitution(defaultType === 'cash' ? 'Wallet' : '');
      setAccountType(defaultType);
      setBalance('');
      setAccountNumber('');
      setColor(
        defaultType === 'cash'
          ? '#B45309'
          : ACCOUNT_COLORS[Math.floor(Math.random() * ACCOUNT_COLORS.length)],
      );
      setIncludeInTotal(true);
      setNotes('');
    }
  }, [open, editingAccount, defaultType]);

  if (!open) return null;

  const isCash = accountType === 'cash';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Enter the account name.');
      return;
    }

    const cleanedNumber = accountNumber.trim().replace(/[^0-9A-Za-z\s\-]/g, '');
    if (!isCash && cleanedNumber.length < FIELD_LIMITS.accountNumberMin) {
      setError(`Enter a valid account number (at least ${FIELD_LIMITS.accountNumberMin} characters).`);
      return;
    }

    const parsedBalance = balance.trim() === '' ? 0 : Number(balance);
    if (!Number.isFinite(parsedBalance)) {
      setError('Enter a valid numeric balance.');
      return;
    }

    setBusy(true);
    try {
      await onSave(
        {
          name: name.trim(),
          institution: institution.trim(),
          accountType,
          balance: parsedBalance,
          accountNumber: isCash ? cleanedNumber || CASH_HAND_ACCOUNT_NUMBER : cleanedNumber,
          color,
          includeInTotal,
          notes: notes.trim(),
        },
        editingAccount ?? null,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="relative w-full sm:max-w-lg max-h-[92vh] bg-surface rounded-t-3xl sm:rounded-2xl border border-line flex flex-col overflow-hidden"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4 shrink-0">
          <h2 id="account-modal-title" className="font-display text-lg font-semibold text-ink">
            {editingAccount
              ? 'Edit account'
              : isCash
                ? 'Declare cash at hand'
                : 'Declare bank account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="acct-name" className="block text-sm font-medium text-ink mb-1.5">
                  Account name
                </label>
                <input
                  id="acct-name"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.accountNameMax}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isCash ? 'Cash at Hand' : 'e.g., Alex Morgan Savings'}
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
              <div>
                <label htmlFor="acct-bank" className="block text-sm font-medium text-ink mb-1.5">
                  {isCash ? 'Location / pocket' : 'Bank or provider'}
                </label>
                <input
                  id="acct-bank"
                  type="text"
                  maxLength={FIELD_LIMITS.institutionMax}
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder={isCash ? 'e.g., Wallet, Home safe' : 'e.g., GTBank, Chase, Monzo'}
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="acct-type" className="block text-sm font-medium text-ink mb-1.5">
                  Account type
                </label>
                <select
                  id="acct-type"
                  value={accountType}
                  onChange={(e) => setAccountType(e.target.value as AccountType)}
                  className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                >
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="acct-balance" className="block text-sm font-medium text-ink mb-1.5">
                  Current balance ({currency})
                </label>
                <input
                  id="acct-balance"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={balance}
                  onChange={(e) => setBalance(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line font-mono tabular-nums text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              {!isCash ? (
                <div>
                  <label htmlFor="acct-number" className="block text-sm font-medium text-ink mb-1.5">
                    Account number <span className="text-expense">*</span>
                  </label>
                  <input
                    id="acct-number"
                    type="text"
                    required
                    minLength={FIELD_LIMITS.accountNumberMin}
                    maxLength={FIELD_LIMITS.accountNumberMax}
                    value={accountNumber}
                    onChange={(e) =>
                      setAccountNumber(
                        e.target.value
                          .replace(/[^0-9A-Za-z\s\-]/g, '')
                          .slice(0, FIELD_LIMITS.accountNumberMax),
                      )
                    }
                    placeholder="Enter full account number"
                    className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line font-mono tabular-nums text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  />
                </div>
              ) : (
                <div>
                  <span className="block text-sm font-medium text-ink mb-1.5">Account type note</span>
                  <p className="text-xs text-ink-muted leading-relaxed pt-1">
                    Cash withdrawals from your banks automatically add to this cash at hand balance.
                  </p>
                </div>
              )}

              <div>
                <span className="block text-sm font-medium text-ink mb-2">Label color</span>
                <div className="flex flex-wrap gap-2">
                  {ACCOUNT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Select color ${hex}`}
                      onClick={() => setColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                        color === hex ? 'ring-2 ring-offset-2 ring-ink ring-offset-surface scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="acct-notes" className="block text-sm font-medium text-ink mb-1.5">
                Note (optional)
              </label>
              <input
                id="acct-notes"
                type="text"
                maxLength={FIELD_LIMITS.accountNotesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isCash ? 'e.g., Daily transport and food cash' : 'e.g., Used for rent and utilities'}
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            <label className="flex items-center gap-3 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInTotal}
                onChange={(e) => setIncludeInTotal(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-accent focus:ring-accent"
              />
              <span className="text-sm text-ink-secondary">Include in total declared balance</span>
            </label>
          </div>

          <div className="px-6 pt-5 pb-sheet-safe border-t border-line bg-surface shrink-0 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-11 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingAccount ? 'Save changes' : 'Add account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeclareBalanceModalProps {
  account: BankAccount | null;
  currency: CurrencyCode;
  onClose: () => void;
  onSubmit: (account: BankAccount, newBalance: number, note: string) => Promise<void>;
}

export function DeclareBalanceModal({
  account,
  currency,
  onClose,
  onSubmit,
}: DeclareBalanceModalProps) {
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!account) return;
    setValue(String(account.balance));
    setNote('');
    setError(null);
  }, [account]);

  if (!account) return null;

  const parsed = Number(value);
  const diff = Number.isFinite(parsed) ? parsed - account.balance : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsed)) {
      setError('Enter a valid balance figure.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(account, parsed, note.trim());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update balance.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full sm:max-w-md bg-surface rounded-t-3xl sm:rounded-2xl border border-line overflow-hidden"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>
        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-ink truncate">
              Update balance
            </h2>
            <p className="text-xs text-ink-muted truncate">
              {account.name} · Previous {formatMoney(account.balance, currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col">
          <div className="px-6 py-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="decl-balance" className="block text-sm font-medium text-ink mb-1.5">
                Actual balance right now ({currency})
              </label>
              <input
                id="decl-balance"
                type="number"
                inputMode="decimal"
                step="0.01"
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full h-12 px-4 rounded-lg bg-surface border border-line font-mono tabular-nums text-lg text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
              {Math.abs(diff) > 0.004 && (
                <p className="text-xs text-ink-muted mt-1.5 font-mono tabular-nums">
                  Adjustment: {formatMoney(diff, currency, { signed: true })}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="decl-note" className="block text-sm font-medium text-ink mb-1.5">
                Reason (optional)
              </label>
              <input
                id="decl-note"
                type="text"
                maxLength={FIELD_LIMITS.snapshotNoteMax}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Reconciled against bank app"
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>
          </div>

          <div className="px-6 pt-5 pb-sheet-safe border-t border-line bg-surface grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-ink hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-11 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save balance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

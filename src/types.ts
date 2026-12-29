import type { Timestamp } from 'firebase/firestore';

export type CurrencyCode =
  | 'USD'
  | 'NGN'
  | 'GBP'
  | 'EUR'
  | 'CAD'
  | 'AUD'
  | 'GHS'
  | 'KES'
  | 'ZAR'
  | 'INR'
  | 'JPY';

export type AccountType =
  | 'checking'
  | 'savings'
  | 'cash'
  | 'credit'
  | 'investment'
  | 'wallet';

export type TransactionType = 'expense' | 'income' | 'transfer';

export type DrawerEntryMode = 'expense' | 'income' | 'transfer' | 'withdrawal';

export type AppView = 'overview' | 'daily' | 'accounts' | 'charts';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlyBudget: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BankAccount {
  id: string;
  ownerId: string;
  name: string;
  institution: string;
  accountType: AccountType;
  balance: number;
  accountNumber?: string;
  /** @deprecated Legacy field kept read-only for older account records */
  lastFour?: string;
  color: string;
  includeInTotal: boolean;
  notes: string;
  balanceUpdatedAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Transaction {
  id: string;
  ownerId: string;
  type: TransactionType;
  amount: number;
  fee: number;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  accountId: string;
  toAccountId: string;
  note: string;
  appliedToBalance: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BalanceSnapshot {
  id: string;
  ownerId: string;
  accountId: string;
  accountName: string;
  previousBalance: number;
  newBalance: number;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt?: Timestamp | null;
}

// Validation limits synced verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  displayNameMax: 80,
  emailMax: 160,
  accountNameMax: 60,
  institutionMax: 60,
  accountNumberMin: 4,
  accountNumberMax: 34,
  accountNotesMax: 200,
  txTitleMax: 100,
  txCategoryMax: 40,
  txNoteMax: 300,
  snapshotNoteMax: 160,
  maxAmount: 1_000_000_000_000,
  maxFee: 1_000_000_000,
} as const;

export const CASH_HAND_ACCOUNT_NUMBER = 'CASH-HAND';
export const CASH_WITHDRAWAL_CATEGORY = 'Cash Withdrawal';

export function isCashAccount(account: Pick<BankAccount, 'accountType'>): boolean {
  return account.accountType === 'cash';
}

export function getDisplayAccountNumber(account: Pick<BankAccount, 'accountNumber' | 'lastFour' | 'accountType'>): string {
  if (account.accountType === 'cash') return 'Physical cash';
  if (account.accountNumber) return account.accountNumber;
  if (account.lastFour) return `••••${account.lastFour}`;
  return '';
}

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: 'USD', symbol: '$', label: 'US Dollar ($)' },
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira (₦)' },
  { code: 'GBP', symbol: '£', label: 'British Pound (£)' },
  { code: 'EUR', symbol: '€', label: 'Euro (€)' },
  { code: 'CAD', symbol: 'CA$', label: 'Canadian Dollar (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar (A$)' },
  { code: 'GHS', symbol: '₵', label: 'Ghanaian Cedi (₵)' },
  { code: 'KES', symbol: 'KSh', label: 'Kenyan Shilling (KSh)' },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand (R)' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee (₹)' },
  { code: 'JPY', symbol: '¥', label: 'Japanese Yen (¥)' },
];

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'checking', label: 'Checking' },
  { value: 'savings', label: 'Savings' },
  { value: 'wallet', label: 'Mobile Wallet' },
  { value: 'cash', label: 'Cash' },
  { value: 'credit', label: 'Credit Card' },
  { value: 'investment', label: 'Investment' },
];

export const ACCOUNT_COLORS: string[] = [
  '#0F5132',
  '#1D4ED8',
  '#0F766E',
  '#334155',
  '#B45309',
  '#BE123C',
  '#4338CA',
  '#4D7C0F',
];

export const EXPENSE_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Food & Dining', color: '#0F766E' },
  { name: 'Housing & Rent', color: '#0F5132' },
  { name: 'Transport', color: '#2563EB' },
  { name: 'Utilities & Bills', color: '#D97706' },
  { name: 'Shopping', color: '#BE123C' },
  { name: 'Subscriptions', color: '#4338CA' },
  { name: 'Health', color: '#0891B2' },
  { name: 'Entertainment', color: '#C2410C' },
  { name: 'Education', color: '#4D7C0F' },
  { name: 'Travel', color: '#7E22CE' },
  { name: 'Personal Care', color: '#64748B' },
  { name: 'Family & Gifts', color: '#A16207' },
  { name: 'Other', color: '#475569' },
];

export const INCOME_CATEGORIES: { name: string; color: string }[] = [
  { name: 'Salary', color: '#15803D' },
  { name: 'Freelance', color: '#0F766E' },
  { name: 'Business', color: '#0F5132' },
  { name: 'Investment', color: '#2563EB' },
  { name: 'Gift', color: '#D97706' },
  { name: 'Refund', color: '#475569' },
  { name: 'Other Income', color: '#64748B' },
];

export function getCategoryColor(name: string): string {
  const match =
    EXPENSE_CATEGORIES.find((c) => c.name === name) ??
    INCOME_CATEGORIES.find((c) => c.name === name);
  return match?.color ?? '#475569';
}

export function getAccountTypeLabel(type: AccountType): string {
  return ACCOUNT_TYPES.find((t) => t.value === type)?.label ?? type;
}

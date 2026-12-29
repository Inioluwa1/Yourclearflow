import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { todayIso } from './format';
import {
  CASH_HAND_ACCOUNT_NUMBER,
  FIELD_LIMITS,
  type AccountType,
  type BankAccount,
  type CurrencyCode,
  type Transaction,
  type TransactionType,
  type UserProfile,
} from '../types';

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function cleanAccountNumber(value: string): string {
  return value.trim().replace(/[^0-9A-Za-z\s\-]/g, '').slice(0, FIELD_LIMITS.accountNumberMax);
}

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

function computeBalanceDeltas(
  type: TransactionType,
  amount: number,
  fee: number,
  accountId: string,
  toAccountId: string,
  direction: 1 | -1,
): Map<string, number> {
  const deltas = new Map<string, number>();
  const add = (id: string, delta: number) => {
    if (!id || !delta) return;
    deltas.set(id, roundMoney((deltas.get(id) ?? 0) + delta));
  };

  if (type === 'expense') {
    add(accountId, -(amount + fee) * direction);
  } else if (type === 'income') {
    add(accountId, (amount - fee) * direction);
  } else if (type === 'transfer') {
    add(accountId, -(amount + fee) * direction);
    add(toAccountId, amount * direction);
  }
  return deltas;
}

// ---- Profile ----
export async function loadOrCreateUserProfile(
  uid: string,
  fallbackDisplayName: string,
  email: string,
  defaultCurrency: CurrencyCode = 'USD',
): Promise<UserProfile> {
  const profilePath = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const displayName =
    clampString(fallbackDisplayName || email.split('@')[0] || 'Account Holder', FIELD_LIMITS.displayNameMax) ||
    'Account Holder';
  const cleanEmail = clampString(email, FIELD_LIMITS.emailMax);

  const payload = {
    uid,
    displayName,
    email: cleanEmail,
    currency: defaultCurrency,
    monthlyBudget: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return {
      uid,
      displayName,
      email: cleanEmail,
      currency: defaultCurrency,
      monthlyBudget: 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName: string; currency: CurrencyCode; monthlyBudget: number },
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const displayName = clampString(updates.displayName, FIELD_LIMITS.displayNameMax) || 'Account Holder';
  const monthlyBudget = Math.max(0, Math.min(FIELD_LIMITS.maxAmount, roundMoney(updates.monthlyBudget)));

  try {
    await updateDoc(ref, {
      displayName,
      currency: updates.currency,
      monthlyBudget,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Bank Accounts & Cash at Hand ----
export interface AccountInput {
  name: string;
  institution: string;
  accountType: AccountType;
  balance: number;
  accountNumber: string;
  color: string;
  includeInTotal: boolean;
  notes: string;
}

export async function createBankAccount(uid: string, input: AccountInput): Promise<string> {
  const accountsCol = collection(db, 'users', uid, 'accounts');
  const acctRef = doc(accountsCol);
  const snapRef = doc(collection(db, 'users', uid, 'balanceSnapshots'));
  const cleanName = clampString(input.name, FIELD_LIMITS.accountNameMax);
  const cleanBalance = Math.max(
    -FIELD_LIMITS.maxAmount,
    Math.min(FIELD_LIMITS.maxAmount, roundMoney(input.balance)),
  );
  const acctNum =
    input.accountType === 'cash'
      ? cleanAccountNumber(input.accountNumber) || CASH_HAND_ACCOUNT_NUMBER
      : cleanAccountNumber(input.accountNumber);

  const batch = writeBatch(db);
  batch.set(acctRef, {
    ownerId: uid,
    name: cleanName,
    institution: clampString(input.institution, FIELD_LIMITS.institutionMax),
    accountType: input.accountType,
    balance: cleanBalance,
    accountNumber: acctNum,
    color: /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color : '#0F5132',
    includeInTotal: Boolean(input.includeInTotal),
    notes: clampString(input.notes, FIELD_LIMITS.accountNotesMax),
    balanceUpdatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(snapRef, {
    ownerId: uid,
    accountId: acctRef.id,
    accountName: cleanName,
    previousBalance: 0,
    newBalance: cleanBalance,
    date: todayIso(),
    note: input.accountType === 'cash' ? 'Opening cash at hand' : 'Opening declared balance',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return acctRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/accounts`);
  }
}

export async function updateBankAccountDetails(
  uid: string,
  account: BankAccount,
  input: AccountInput,
): Promise<void> {
  const acctRef = doc(db, 'users', uid, 'accounts', account.id);
  const cleanName = clampString(input.name, FIELD_LIMITS.accountNameMax);
  const cleanBalance = Math.max(
    -FIELD_LIMITS.maxAmount,
    Math.min(FIELD_LIMITS.maxAmount, roundMoney(input.balance)),
  );
  const acctNum =
    input.accountType === 'cash'
      ? cleanAccountNumber(input.accountNumber) || CASH_HAND_ACCOUNT_NUMBER
      : cleanAccountNumber(input.accountNumber);
  const balanceChanged = Math.abs(cleanBalance - account.balance) > 0.001;

  const batch = writeBatch(db);
  if (balanceChanged) {
    batch.update(acctRef, {
      name: cleanName,
      institution: clampString(input.institution, FIELD_LIMITS.institutionMax),
      accountType: input.accountType,
      balance: cleanBalance,
      accountNumber: acctNum,
      color: /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color : '#0F5132',
      includeInTotal: Boolean(input.includeInTotal),
      notes: clampString(input.notes, FIELD_LIMITS.accountNotesMax),
      balanceUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snapRef = doc(collection(db, 'users', uid, 'balanceSnapshots'));
    batch.set(snapRef, {
      ownerId: uid,
      accountId: account.id,
      accountName: cleanName,
      previousBalance: roundMoney(account.balance),
      newBalance: cleanBalance,
      date: todayIso(),
      note: 'Updated during account edit',
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(acctRef, {
      name: cleanName,
      institution: clampString(input.institution, FIELD_LIMITS.institutionMax),
      accountType: input.accountType,
      accountNumber: acctNum,
      color: /^#[0-9a-fA-F]{6}$/.test(input.color) ? input.color : '#0F5132',
      includeInTotal: Boolean(input.includeInTotal),
      notes: clampString(input.notes, FIELD_LIMITS.accountNotesMax),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/accounts/${account.id}`);
  }
}

export async function declareAccountBalance(
  uid: string,
  account: BankAccount,
  newBalance: number,
  note: string,
): Promise<void> {
  const cleanBalance = Math.max(
    -FIELD_LIMITS.maxAmount,
    Math.min(FIELD_LIMITS.maxAmount, roundMoney(newBalance)),
  );
  const acctRef = doc(db, 'users', uid, 'accounts', account.id);
  const snapRef = doc(collection(db, 'users', uid, 'balanceSnapshots'));

  const batch = writeBatch(db);
  batch.update(acctRef, {
    balance: cleanBalance,
    balanceUpdatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(snapRef, {
    ownerId: uid,
    accountId: account.id,
    accountName: clampString(account.name, FIELD_LIMITS.accountNameMax),
    previousBalance: roundMoney(account.balance),
    newBalance: cleanBalance,
    date: todayIso(),
    note: clampString(note || 'Manual balance check', FIELD_LIMITS.snapshotNoteMax),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/accounts/${account.id}`);
  }
}

export async function deleteBankAccount(uid: string, accountId: string): Promise<void> {
  const path = `users/${uid}/accounts/${accountId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'accounts', accountId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Special sentinel ID used when creating Cash at Hand atomically in the same batch as a transaction
export const AUTO_CASH_ACCOUNT_ID = '__AUTO_CASH_HAND__';

// ---- Transactions ----
export interface TransactionInput {
  type: TransactionType;
  amount: number;
  fee: number;
  date: string;
  title: string;
  category: string;
  accountId: string;
  toAccountId: string;
  note: string;
  applyToBalance: boolean;
}

export async function createTransaction(
  uid: string,
  input: TransactionInput,
  accounts: BankAccount[],
): Promise<string> {
  const txRef = doc(collection(db, 'users', uid, 'transactions'));
  const cleanAmount = Math.max(0.01, Math.min(FIELD_LIMITS.maxAmount, roundMoney(input.amount)));
  const cleanFee = Math.max(0, Math.min(FIELD_LIMITS.maxFee, roundMoney(input.fee || 0)));

  const batch = writeBatch(db);
  let resolvedAccountId = input.accountId;
  let resolvedToAccountId = input.type === 'transfer' ? input.toAccountId : '';

  const accountIds = new Set(accounts.map((a) => a.id));
  const needsAutoCash =
    resolvedAccountId === AUTO_CASH_ACCOUNT_ID || resolvedToAccountId === AUTO_CASH_ACCOUNT_ID;

  let createdCashId: string | null = null;
  if (needsAutoCash) {
    const existingCash = accounts.find((a) => a.accountType === 'cash');
    if (existingCash) {
      if (resolvedAccountId === AUTO_CASH_ACCOUNT_ID) resolvedAccountId = existingCash.id;
      if (resolvedToAccountId === AUTO_CASH_ACCOUNT_ID) resolvedToAccountId = existingCash.id;
    } else {
      const cashRef = doc(collection(db, 'users', uid, 'accounts'));
      createdCashId = cashRef.id;
      const initialCashBalance = input.applyToBalance
        ? input.type === 'transfer' && resolvedToAccountId === AUTO_CASH_ACCOUNT_ID
          ? cleanAmount
          : input.type === 'income' && resolvedAccountId === AUTO_CASH_ACCOUNT_ID
            ? cleanAmount - cleanFee
            : input.type === 'expense' && resolvedAccountId === AUTO_CASH_ACCOUNT_ID
              ? -(cleanAmount + cleanFee)
              : 0
        : 0;

      batch.set(cashRef, {
        ownerId: uid,
        name: 'Cash at Hand',
        institution: 'Wallet',
        accountType: 'cash',
        balance: roundMoney(initialCashBalance),
        accountNumber: CASH_HAND_ACCOUNT_NUMBER,
        color: '#B45309',
        includeInTotal: true,
        notes: 'Physical cash withdrawn from bank or held directly',
        balanceUpdatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (resolvedAccountId === AUTO_CASH_ACCOUNT_ID) resolvedAccountId = cashRef.id;
      if (resolvedToAccountId === AUTO_CASH_ACCOUNT_ID) resolvedToAccountId = cashRef.id;
      accountIds.add(cashRef.id);
    }
  }

  const shouldApply =
    input.applyToBalance &&
    accountIds.has(resolvedAccountId) &&
    (input.type !== 'transfer' || accountIds.has(resolvedToAccountId));

  batch.set(txRef, {
    ownerId: uid,
    type: input.type,
    amount: cleanAmount,
    fee: cleanFee,
    date: input.date,
    title: clampString(input.title, FIELD_LIMITS.txTitleMax),
    category: clampString(input.category, FIELD_LIMITS.txCategoryMax),
    accountId: resolvedAccountId,
    toAccountId: resolvedToAccountId,
    note: clampString(input.note, FIELD_LIMITS.txNoteMax),
    appliedToBalance: shouldApply,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (shouldApply) {
    const deltas = computeBalanceDeltas(
      input.type,
      cleanAmount,
      cleanFee,
      resolvedAccountId,
      resolvedToAccountId,
      1,
    );
    deltas.forEach((delta, accountId) => {
      // Skip updating the freshly created cash doc because its initial balance already includes this entry
      if (accountId === createdCashId) return;
      if (Math.abs(delta) > 0.001 && accountIds.has(accountId)) {
        batch.update(doc(db, 'users', uid, 'accounts', accountId), {
          balance: increment(delta),
          balanceUpdatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  }

  try {
    await batch.commit();
    return txRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/transactions`);
  }
}

export async function updateTransaction(
  uid: string,
  previous: Transaction,
  input: TransactionInput,
  accounts: BankAccount[],
): Promise<void> {
  const txRef = doc(db, 'users', uid, 'transactions', previous.id);
  const cleanAmount = Math.max(0.01, Math.min(FIELD_LIMITS.maxAmount, roundMoney(input.amount)));
  const cleanFee = Math.max(0, Math.min(FIELD_LIMITS.maxFee, roundMoney(input.fee || 0)));

  const batch = writeBatch(db);
  let resolvedAccountId = input.accountId;
  let resolvedToAccountId = input.type === 'transfer' ? input.toAccountId : '';

  const accountIds = new Set(accounts.map((a) => a.id));
  const needsAutoCash =
    resolvedAccountId === AUTO_CASH_ACCOUNT_ID || resolvedToAccountId === AUTO_CASH_ACCOUNT_ID;

  let createdCashId: string | null = null;
  if (needsAutoCash) {
    const existingCash = accounts.find((a) => a.accountType === 'cash');
    if (existingCash) {
      if (resolvedAccountId === AUTO_CASH_ACCOUNT_ID) resolvedAccountId = existingCash.id;
      if (resolvedToAccountId === AUTO_CASH_ACCOUNT_ID) resolvedToAccountId = existingCash.id;
    } else {
      const cashRef = doc(collection(db, 'users', uid, 'accounts'));
      createdCashId = cashRef.id;
      const initialCashBalance = input.applyToBalance
        ? input.type === 'transfer' && resolvedToAccountId === AUTO_CASH_ACCOUNT_ID
          ? cleanAmount
          : input.type === 'income' && resolvedAccountId === AUTO_CASH_ACCOUNT_ID
            ? cleanAmount - cleanFee
            : input.type === 'expense' && resolvedAccountId === AUTO_CASH_ACCOUNT_ID
              ? -(cleanAmount + cleanFee)
              : 0
        : 0;

      batch.set(cashRef, {
        ownerId: uid,
        name: 'Cash at Hand',
        institution: 'Wallet',
        accountType: 'cash',
        balance: roundMoney(initialCashBalance),
        accountNumber: CASH_HAND_ACCOUNT_NUMBER,
        color: '#B45309',
        includeInTotal: true,
        notes: 'Physical cash withdrawn from bank or held directly',
        balanceUpdatedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (resolvedAccountId === AUTO_CASH_ACCOUNT_ID) resolvedAccountId = cashRef.id;
      if (resolvedToAccountId === AUTO_CASH_ACCOUNT_ID) resolvedToAccountId = cashRef.id;
      accountIds.add(cashRef.id);
    }
  }

  const shouldApply =
    input.applyToBalance &&
    accountIds.has(resolvedAccountId) &&
    (input.type !== 'transfer' || accountIds.has(resolvedToAccountId));

  const netDeltas = new Map<string, number>();
  const addNet = (id: string, delta: number) => {
    if (!id || !accountIds.has(id) || id === createdCashId) return;
    netDeltas.set(id, roundMoney((netDeltas.get(id) ?? 0) + delta));
  };

  if (previous.appliedToBalance) {
    computeBalanceDeltas(
      previous.type,
      previous.amount,
      previous.fee || 0,
      previous.accountId,
      previous.toAccountId,
      -1,
    ).forEach((delta, id) => addNet(id, delta));
  }

  if (shouldApply) {
    computeBalanceDeltas(
      input.type,
      cleanAmount,
      cleanFee,
      resolvedAccountId,
      resolvedToAccountId,
      1,
    ).forEach((delta, id) => addNet(id, delta));
  }

  batch.update(txRef, {
    type: input.type,
    amount: cleanAmount,
    fee: cleanFee,
    date: input.date,
    title: clampString(input.title, FIELD_LIMITS.txTitleMax),
    category: clampString(input.category, FIELD_LIMITS.txCategoryMax),
    accountId: resolvedAccountId,
    toAccountId: resolvedToAccountId,
    note: clampString(input.note, FIELD_LIMITS.txNoteMax),
    appliedToBalance: shouldApply,
    updatedAt: serverTimestamp(),
  });

  netDeltas.forEach((delta, accountId) => {
    if (Math.abs(delta) > 0.001) {
      batch.update(doc(db, 'users', uid, 'accounts', accountId), {
        balance: increment(delta),
        balanceUpdatedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/transactions/${previous.id}`);
  }
}

export async function deleteTransaction(
  uid: string,
  tx: Transaction,
  accounts: BankAccount[],
): Promise<void> {
  const txRef = doc(db, 'users', uid, 'transactions', tx.id);
  const accountIds = new Set(accounts.map((a) => a.id));
  const batch = writeBatch(db);

  batch.delete(txRef);

  if (tx.appliedToBalance) {
    computeBalanceDeltas(
      tx.type,
      tx.amount,
      tx.fee || 0,
      tx.accountId,
      tx.toAccountId,
      -1,
    ).forEach((delta, accountId) => {
      if (Math.abs(delta) > 0.001 && accountIds.has(accountId)) {
        batch.update(doc(db, 'users', uid, 'accounts', accountId), {
          balance: increment(delta),
          balanceUpdatedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/transactions/${tx.id}`);
  }
}

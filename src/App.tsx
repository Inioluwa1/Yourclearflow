import { useCallback, useEffect, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { MapPin, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { OverviewPage } from './components/OverviewPage';
import { DailyLogPage } from './components/DailyLogPage';
import { AccountsPage } from './components/AccountsPage';
import { AnalyticsPage } from './components/AnalyticsPage';
import { TransactionDrawer } from './components/TransactionDrawer';
import { AccountModal, DeclareBalanceModal } from './components/AccountModal';
import { SettingsModal } from './components/SettingsModal';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import { isValidIsoDateString, todayIso } from './lib/format';
import {
  createBankAccount,
  createTransaction,
  declareAccountBalance,
  deleteBankAccount,
  deleteTransaction,
  updateBankAccountDetails,
  updateTransaction,
  type AccountInput,
  type TransactionInput,
} from './lib/ledgerService';
import type {
  AccountType,
  AppView,
  BalanceSnapshot,
  BankAccount,
  CurrencyCode,
  DrawerEntryMode,
  Transaction,
} from './types';

function parseHashRoute(): { view: AppView; date: string } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash.startsWith('day/')) {
    const candidate = hash.slice(4, 14);
    if (isValidIsoDateString(candidate)) {
      return { view: 'daily', date: candidate };
    }
    return { view: 'daily', date: todayIso() };
  }
  if (hash === 'daily') return { view: 'daily', date: todayIso() };
  if (hash === 'accounts') return { view: 'accounts', date: todayIso() };
  if (hash === 'charts') return { view: 'charts', date: todayIso() };
  return { view: 'overview', date: todayIso() };
}

function setHashRoute(view: AppView, date: string) {
  const next = view === 'daily' ? `#/day/${date}` : `#/${view}`;
  if (window.location.hash !== next) {
    window.location.hash = next;
  }
}

function LedgerWorkspace() {
  const {
    user,
    profile,
    authReady,
    profileLoading,
    detectedLocation,
    showCurrencyPrompt,
    dismissCurrencyPrompt,
    saveProfile,
  } = useAuth();
  const initialRoute = parseHashRoute();

  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [selectedDate, setSelectedDate] = useState<string>(initialRoute.date);

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [snapshots, setSnapshots] = useState<BalanceSnapshot[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Modals / Drawers
  const [txDrawerOpen, setTxDrawerOpen] = useState(false);
  const [txDefaultDate, setTxDefaultDate] = useState<string>(todayIso());
  const [txDefaultMode, setTxDefaultMode] = useState<DrawerEntryMode>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountDefaultType, setAccountDefaultType] = useState<AccountType>('checking');
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [declaringAccount, setDeclaringAccount] = useState<BankAccount | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setActiveView(parsed.view);
      if (parsed.view === 'daily') {
        setSelectedDate(parsed.date);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback(
    (view: AppView) => {
      setActiveView(view);
      setHashRoute(view, selectedDate);
      window.scrollTo({ top: 0 });
    },
    [selectedDate],
  );

  const handleSelectDate = useCallback((isoDate: string) => {
    setSelectedDate(isoDate);
    setHashRoute('daily', isoDate);
  }, []);

  // Live private Firestore subscriptions strictly gated on authReady & uid
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) {
      setAccounts([]);
      setTransactions([]);
      setSnapshots([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let settledCount = 0;
    const markSettled = () => {
      settledCount += 1;
      if (settledCount >= 2) setDataLoading(false);
    };

    const accountsPath = `users/${uid}/accounts`;
    const accountsQ = query(
      collection(db, 'users', uid, 'accounts'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubAccounts = onSnapshot(
      accountsQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BankAccount, 'id'>),
        }));
        rows.sort((a, b) => {
          // Show bank accounts first, cash at hand neatly grouped after
          if (a.accountType === 'cash' && b.accountType !== 'cash') return 1;
          if (a.accountType !== 'cash' && b.accountType === 'cash') return -1;
          return a.name.localeCompare(b.name);
        });
        setAccounts(rows);
        markSettled();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, accountsPath);
      },
    );

    const txPath = `users/${uid}/transactions`;
    const txQ = query(
      collection(db, 'users', uid, 'transactions'),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubTx = onSnapshot(
      txQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Transaction, 'id'>),
        }));
        rows.sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setTransactions(rows);
        markSettled();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, txPath);
      },
    );

    const snapPath = `users/${uid}/balanceSnapshots`;
    const snapQ = query(
      collection(db, 'users', uid, 'balanceSnapshots'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubSnaps = onSnapshot(
      snapQ,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BalanceSnapshot, 'id'>),
        }));
        rows.sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          const ta = a.createdAt?.toMillis?.() ?? 0;
          const tb = b.createdAt?.toMillis?.() ?? 0;
          return tb - ta;
        });
        setSnapshots(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, snapPath);
      },
    );

    return () => {
      unsubAccounts();
      unsubTx();
      unsubSnaps();
    };
  }, [authReady, uid]);

  // Handlers
  const openLogDrawer = (date?: string, mode: DrawerEntryMode = 'expense') => {
    setEditingTx(null);
    setTxDefaultDate(date ?? (activeView === 'daily' ? selectedDate : todayIso()));
    setTxDefaultMode(mode);
    setTxDrawerOpen(true);
  };

  const openEditDrawer = (tx: Transaction) => {
    setEditingTx(tx);
    setTxDrawerOpen(true);
  };

  const openAddAccount = (type: AccountType = 'checking') => {
    setEditingAccount(null);
    setAccountDefaultType(type);
    setAccountModalOpen(true);
  };

  const handleSaveTransaction = async (
    input: TransactionInput,
    existing: Transaction | null,
  ) => {
    if (!uid) return;
    if (existing) {
      await updateTransaction(uid, existing, input, accounts);
      showToast('Transaction updated');
    } else {
      await createTransaction(uid, input, accounts);
      showToast(
        input.category === 'Cash Withdrawal' ? 'Cash withdrawal logged' : 'Transaction logged',
      );
    }
  };

  const handleDeleteTransaction = async (tx: Transaction) => {
    if (!uid) return;
    await deleteTransaction(uid, tx, accounts);
    showToast('Transaction deleted');
  };

  const handleSaveAccount = async (input: AccountInput, existing: BankAccount | null) => {
    if (!uid) return;
    if (existing) {
      await updateBankAccountDetails(uid, existing, input);
      showToast('Account updated');
    } else {
      await createBankAccount(uid, input);
      showToast(input.accountType === 'cash' ? 'Cash at hand added' : 'Bank account added');
    }
  };

  const handleDeclareBalance = async (
    account: BankAccount,
    newBalance: number,
    note: string,
  ) => {
    if (!uid) return;
    await declareAccountBalance(uid, account, newBalance, note);
    showToast(`${account.name} balance updated`);
  };

  const handleDeleteAccount = async (account: BankAccount) => {
    if (!uid) return;
    await deleteBankAccount(uid, account.id);
    showToast(`${account.name} removed`);
  };

  const handleSwitchDetectedCurrency = async () => {
    if (!profile || !detectedLocation) return;
    await saveProfile({
      displayName: profile.displayName,
      currency: detectedLocation.currency,
      monthlyBudget: profile.monthlyBudget,
    });
    showToast(`Currency updated to ${detectedLocation.currency}`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="text-sm text-ink-muted">Loading Clearflow...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const currency: CurrencyCode = profile?.currency ?? detectedLocation?.currency ?? 'USD';
  const loading = profileLoading || dataLoading;

  return (
    <AppShell
      activeView={activeView}
      onNavigate={navigate}
      onQuickLog={() => openLogDrawer()}
      onOpenSettings={() => setSettingsOpen(true)}
      profile={profile}
      userEmail={user.email ?? ''}
    >
      {showCurrencyPrompt && detectedLocation && (
        <div className="mb-5 rounded-2xl border border-line bg-surface px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
            <MapPin className="w-4 h-4 text-accent shrink-0" />
            <span>
              Your location appears to use <strong className="text-ink">{detectedLocation.currency}</strong>{' '}
              ({detectedLocation.label}). Switch your default currency from USD?
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSwitchDetectedCurrency}
              className="h-9 px-3.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-medium cursor-pointer whitespace-nowrap"
            >
              Use {detectedLocation.currency}
            </button>
            <button
              type="button"
              onClick={dismissCurrencyPrompt}
              aria-label="Keep USD"
              className="h-9 w-9 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {activeView === 'overview' && (
        <OverviewPage
          profile={profile}
          accounts={accounts}
          transactions={transactions}
          currency={currency}
          loading={loading}
          onNavigate={navigate}
          onLogTransaction={(d, mode) => openLogDrawer(d, mode ?? 'expense')}
          onEditTransaction={openEditDrawer}
          onAddAccount={() => openAddAccount('checking')}
          onDeclareBalance={(acct) => setDeclaringAccount(acct)}
        />
      )}

      {activeView === 'daily' && (
        <DailyLogPage
          selectedDate={selectedDate}
          onSelectDate={handleSelectDate}
          accounts={accounts}
          transactions={transactions}
          currency={currency}
          loading={loading}
          onLogForDay={openLogDrawer}
          onEditTransaction={openEditDrawer}
        />
      )}

      {activeView === 'accounts' && (
        <AccountsPage
          accounts={accounts}
          transactions={transactions}
          snapshots={snapshots}
          currency={currency}
          loading={loading}
          onAddAccount={() => openAddAccount('checking')}
          onAddCashAccount={() => openAddAccount('cash')}
          onWithdrawCash={() => openLogDrawer(todayIso(), 'withdrawal')}
          onEditAccount={(acct) => {
            setEditingAccount(acct);
            setAccountDefaultType(acct.accountType);
            setAccountModalOpen(true);
          }}
          onDeclareBalance={(acct) => setDeclaringAccount(acct)}
          onDeleteAccount={handleDeleteAccount}
        />
      )}

      {activeView === 'charts' && (
        <AnalyticsPage
          accounts={accounts}
          transactions={transactions}
          currency={currency}
          loading={loading}
          onEditTransaction={openEditDrawer}
        />
      )}

      {/* Drawers & Modals */}
      <TransactionDrawer
        open={txDrawerOpen}
        onClose={() => setTxDrawerOpen(false)}
        accounts={accounts}
        currency={currency}
        defaultDate={txDefaultDate}
        defaultMode={txDefaultMode}
        editingTransaction={editingTx}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onOpenAddAccount={() => openAddAccount('checking')}
      />

      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        currency={currency}
        editingAccount={editingAccount}
        defaultType={accountDefaultType}
        onSave={handleSaveAccount}
      />

      <DeclareBalanceModal
        account={declaringAccount}
        currency={currency}
        onClose={() => setDeclaringAccount(null)}
        onSubmit={handleDeclareBalance}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <LedgerWorkspace />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

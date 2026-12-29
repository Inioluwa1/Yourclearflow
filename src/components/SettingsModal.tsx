import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, MailCheck, MapPin, Moon, Sun, X } from 'lucide-react';
import { CURRENCIES, FIELD_LIMITS, type CurrencyCode, type UserProfile } from '../types';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { detectCurrencyFromLocation } from '../lib/locationCurrency';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
}

export function SettingsModal({ open, onClose, profile }: SettingsModalProps) {
  const { user, saveProfile, logout, resendVerificationEmail, refreshAuthUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const [displayName, setDisplayName] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [busy, setBusy] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDisplayName(profile?.displayName ?? user?.displayName ?? '');
    setCurrency(profile?.currency ?? 'USD');
    setMonthlyBudget(profile?.monthlyBudget ? String(profile.monthlyBudget) : '');
    setVerifyMsg(null);
    setLocationMsg(null);
    setError(null);
  }, [open, profile, user]);

  if (!open) return null;

  const handleDetectLocation = async () => {
    setDetecting(true);
    setLocationMsg(null);
    try {
      const detected = await detectCurrencyFromLocation();
      setCurrency(detected.currency);
      setLocationMsg(`Detected ${detected.currency} from ${detected.label}. Save to apply.`);
    } catch {
      setLocationMsg('Could not detect location right now.');
    } finally {
      setDetecting(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedBudget = monthlyBudget.trim() ? Number(monthlyBudget) : 0;
    if (!Number.isFinite(parsedBudget) || parsedBudget < 0) {
      setError('Monthly budget must be 0 or greater.');
      return;
    }
    setBusy(true);
    try {
      await saveProfile({
        displayName: displayName.trim() || 'Account Holder',
        currency,
        monthlyBudget: parsedBudget,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setVerifyMsg(null);
    try {
      await resendVerificationEmail();
      setVerifyMsg('Verification link sent to your email.');
    } catch {
      setVerifyMsg('Could not send right now. Try again shortly.');
    }
  };

  const handleCheckVerified = async () => {
    await refreshAuthUser();
    setVerifyMsg('Status refreshed.');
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
        aria-labelledby="settings-modal-title"
        className="relative w-full sm:max-w-md max-h-[92vh] bg-surface rounded-t-3xl sm:rounded-2xl border border-line flex flex-col overflow-hidden"
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        <div className="px-6 py-4 border-b border-line flex items-center justify-between gap-4 shrink-0">
          <h2 id="settings-modal-title" className="font-display text-lg font-semibold text-ink">
            Account & preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-line px-4 py-3 text-sm">
              <div className="text-ink font-medium truncate">{user?.email || 'Signed in account'}</div>
              <div className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5">
                {user?.emailVerified ? (
                  <>
                    <MailCheck className="w-3.5 h-3.5 text-income shrink-0" />
                    <span>Email verified</span>
                  </>
                ) : (
                  <span>Email verification pending</span>
                )}
              </div>
              {!user?.emailVerified && (
                <div className="flex items-center gap-4 mt-2 text-xs">
                  <button
                    type="button"
                    onClick={handleResend}
                    className="font-medium text-accent hover:underline cursor-pointer"
                  >
                    Resend link
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckVerified}
                    className="font-medium text-ink-secondary hover:underline cursor-pointer"
                  >
                    I have verified
                  </button>
                </div>
              )}
              {verifyMsg && <p className="text-xs text-accent mt-2">{verifyMsg}</p>}
            </div>

            {/* Light / Dark theme selector */}
            <div>
              <span className="block text-sm font-medium text-ink mb-1.5">Appearance</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setTheme('light')}
                  className={`h-10 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Sun className="w-4 h-4" />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme('dark')}
                  className={`h-10 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-surface text-ink shadow-sm'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  <Moon className="w-4 h-4" />
                  <span>Dark</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="pref-name" className="block text-sm font-medium text-ink mb-1.5">
                Display name
              </label>
              <input
                id="pref-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="pref-currency" className="block text-sm font-medium text-ink">
                  Currency
                </label>
                <button
                  type="button"
                  disabled={detecting}
                  onClick={handleDetectLocation}
                  className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <MapPin className="w-3 h-3" />
                  <span>{detecting ? 'Detecting...' : 'Detect from location'}</span>
                </button>
              </div>
              <select
                id="pref-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full h-11 px-3 rounded-lg bg-surface border border-line text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              {locationMsg && <p className="text-xs text-ink-muted mt-1.5">{locationMsg}</p>}
            </div>

            <div>
              <label htmlFor="pref-budget" className="block text-sm font-medium text-ink mb-1.5">
                Monthly spending target (optional)
              </label>
              <input
                id="pref-budget"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(e.target.value)}
                placeholder="e.g., 2500"
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line font-mono tabular-nums text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>
          </div>

          <div className="px-6 pt-5 pb-sheet-safe border-t border-line bg-surface shrink-0 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={async () => {
                await logout();
                onClose();
              }}
              className="h-11 px-4 rounded-lg border border-line bg-surface text-sm font-medium text-expense hover:bg-red-50 dark:hover:bg-red-950/35 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign out</span>
            </button>

            <button
              type="submit"
              disabled={busy}
              className="h-11 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

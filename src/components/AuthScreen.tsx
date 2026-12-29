import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { mapAuthError, useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

type AuthMode = 'login' | 'signup' | 'reset';

const AUTH_IMAGE = '/src/assets/images/auth_ledger_panel_1798463594725.jpg';

export function AuthScreen() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'signup') {
        if (!name.trim()) {
          setError('Please enter your name.');
          setBusy(false);
          return;
        }
        await signUpWithEmail(name, email, password);
      } else {
        await resetPassword(email);
        setNotice('Password reset instructions have been sent to your email.');
      }
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink grid lg:grid-cols-12 items-stretch">
      {/* Left editorial visual column (desktop) */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative overflow-hidden bg-[#14231C]">
        {!imgFailed ? (
          <img
            src={AUTH_IMAGE}
            alt="Minimalist linen financial ledger notebook and brass pen on a sunlit wooden desk"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#0F5132] via-[#132A20] to-[#0F172A]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />
        <div className="absolute inset-0 flex flex-col justify-between p-12 text-white">
          <div className="font-display text-xl font-bold tracking-tight">Clearflow</div>
          <div className="max-w-md space-y-4">
            <h1 className="font-display text-3xl xl:text-4xl font-semibold leading-tight tracking-tight text-white">
              Replace messy spreadsheets with a private daily cash flow ledger.
            </h1>
            <p className="text-sm leading-relaxed text-white/85">
              Declare what sits in every bank account, log daily spending and transfers in seconds,
              and see exactly what percentage of your income goes where each week and month.
            </p>
            <div className="flex items-center gap-2 text-xs text-white/75 pt-2">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Private workspace · Every user sees only their own records</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right authentication column */}
      <div className="lg:col-span-7 xl:col-span-6 flex flex-col justify-center px-6 pt-10 pb-14 sm:px-12 lg:px-16 relative">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="absolute top-5 right-5 h-10 w-10 rounded-lg border border-line bg-surface hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-ink-secondary cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="w-full max-w-[420px] mx-auto">
          <div className="lg:hidden mb-8">
            <span className="font-display text-xl font-bold tracking-tight text-ink">
              Clearflow
            </span>
          </div>

          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              {mode === 'login' && 'Sign in to your ledger'}
              {mode === 'signup' && 'Create your private account'}
              {mode === 'reset' && 'Reset your password'}
            </h2>
            <p className="text-sm text-ink-secondary mt-2">
              {mode === 'login' && 'Pick up where you left off across all your declared accounts.'}
              {mode === 'signup' &&
                'Start tracking your bank balances, daily logs, and spending percentages privately.'}
              {mode === 'reset' && 'Enter your account email and we will send a reset link.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={busy}
                className="w-full h-11 px-4 rounded-lg bg-surface border border-line hover:bg-slate-50 dark:hover:bg-slate-800 text-ink text-sm font-medium flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="my-6 flex items-center gap-3 text-xs text-ink-muted">
                <span className="h-px flex-1 bg-line" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-line" />
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-300 leading-relaxed"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-200 leading-relaxed"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-sm font-medium text-ink mb-1.5">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-ink mb-1.5">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                maxLength={160}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-accent hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                    className="w-full h-11 pl-3.5 pr-11 rounded-lg bg-surface border border-line text-sm text-ink placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 mt-3"
            >
              <span>
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'signup'
                      ? 'Create account'
                      : 'Send reset link'}
              </span>
              {!busy && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-ink-secondary">
            {mode === 'login' && (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-accent hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            )}
            {mode === 'signup' && (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-accent hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </>
            )}
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="font-medium text-accent hover:underline cursor-pointer"
              >
                Back to sign in
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

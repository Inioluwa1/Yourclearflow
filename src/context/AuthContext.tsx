import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { loadOrCreateUserProfile, updateUserProfile } from '../lib/ledgerService';
import {
  detectCurrencyFromLocation,
  type DetectedLocationCurrency,
} from '../lib/locationCurrency';
import type { CurrencyCode, UserProfile } from '../types';

export interface AuthErrorInfo {
  message: string;
  needsEmailProviderSetup?: boolean;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  detectedLocation: DetectedLocationCurrency | null;
  dismissCurrencyPrompt: () => void;
  showCurrencyPrompt: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  saveProfile: (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudget: number;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function mapAuthError(error: unknown): AuthErrorInfo {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        message:
          'Email/Password sign-in is not yet enabled in your Firebase Console. Open Firebase Console → Authentication → Sign-in method → enable Email/Password, or continue with Google below.',
        needsEmailProviderSetup: true,
      };
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.' };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { message: 'Incorrect email or password. Please check your details and try again.' };
    case 'auth/email-already-in-use':
      return { message: 'An account with this email already exists. Try signing in instead.' };
    case 'auth/weak-password':
      return { message: 'Please choose a password with at least 6 characters.' };
    case 'auth/too-many-requests':
      return { message: 'Too many attempts right now. Please wait a moment and try again.' };
    case 'auth/popup-closed-by-user':
      return { message: 'Sign-in window was closed before completing.' };
    case 'auth/network-request-failed':
      return { message: 'Network error. Please check your internet connection.' };
    default:
      return {
        message:
          error instanceof Error ? error.message : 'Unable to complete authentication right now.',
      };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [detectedLocation, setDetectedLocation] = useState<DetectedLocationCurrency | null>(null);
  const [promptDismissed, setPromptDismissed] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfile(null);
        setProfileLoading(false);
        setDetectedLocation(null);
        setPromptDismissed(false);
        return;
      }

      const dismissedKey = `clearflow_loc_currency_dismissed_${nextUser.uid}`;
      try {
        setPromptDismissed(window.localStorage.getItem(dismissedKey) === '1');
      } catch {
        setPromptDismissed(false);
      }

      setProfileLoading(true);
      try {
        const locationResult = await detectCurrencyFromLocation();
        setDetectedLocation(locationResult);

        const loaded = await loadOrCreateUserProfile(
          nextUser.uid,
          nextUser.displayName ?? '',
          nextUser.email ?? '',
          locationResult.currency,
        );
        setProfile(loaded);
      } catch (err) {
        console.error('Failed to load user profile:', err);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const dismissCurrencyPrompt = () => {
    setPromptDismissed(true);
    if (user) {
      try {
        window.localStorage.setItem(`clearflow_loc_currency_dismissed_${user.uid}`, '1');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUpWithEmail = async (name: string, email: string, password: string) => {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const trimmedName = name.trim().slice(0, 80);
    if (trimmedName) {
      await updateProfile(credential.user, { displayName: trimmedName });
    }
    try {
      await sendEmailVerification(credential.user);
    } catch {
      // Verification email delivery may fail silently if quota is limited; user can resend later.
    }
    const locationResult = await detectCurrencyFromLocation();
    setDetectedLocation(locationResult);
    const loaded = await loadOrCreateUserProfile(
      credential.user.uid,
      trimmedName || email.split('@')[0] || 'Account Holder',
      credential.user.email ?? email.trim(),
      locationResult.currency,
    );
    setProfile(loaded);
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
  };

  const saveProfile = async (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlyBudget: number;
  }) => {
    if (!user) return;
    await updateUserProfile(user.uid, updates);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            displayName: updates.displayName.trim().slice(0, 80) || prev.displayName,
            currency: updates.currency,
            monthlyBudget: updates.monthlyBudget,
          }
        : prev,
    );
    dismissCurrencyPrompt();
  };

  const logout = async () => {
    await signOut(auth);
  };

  const showCurrencyPrompt = Boolean(
    user &&
      profile &&
      detectedLocation &&
      !promptDismissed &&
      profile.currency === 'USD' &&
      detectedLocation.currency !== 'USD',
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        detectedLocation,
        showCurrencyPrompt,
        dismissCurrencyPrompt,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        resendVerificationEmail,
        refreshAuthUser,
        saveProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

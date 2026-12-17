import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User
} from 'firebase/auth';
import { auth, googleProvider, isCloudSyncAvailable } from '../lib/firebase';

export interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAvailable: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signInWithGoogle: (language?: 'et' | 'en') => Promise<boolean>;
  signOutUser: () => Promise<void>;
  clearAuthError: () => void;
}

const DEFAULT_GUEST_AUTH: AuthContextValue = {
  user: null,
  authReady: true,
  isAvailable: false,
  isSigningIn: false,
  authError: null,
  signInWithGoogle: async () => false,
  signOutUser: async () => {},
  clearAuthError: () => {}
};

const AuthContext = createContext<AuthContextValue>(DEFAULT_GUEST_AUTH);

function mapFirebaseAuthError(error: unknown, language: 'et' | 'en'): string {
  const isEn = language === 'en';
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  if (code === 'auth/popup-blocked') {
    return isEn
      ? 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
      : 'Brauser blokeeris sisselogimise akna. Luba hüpikaknad sellel lehel ja proovi uuesti.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return isEn
      ? 'Sign-in was canceled before completion.'
      : 'Sisselogimine katkestati enne lõpetamist.';
  }
  if (code === 'auth/network-request-failed') {
    return isEn
      ? 'No internet connection. Your garden stays saved locally on this device.'
      : 'Võrguühendus puudub. Sinu aia andmed püsivad turvaliselt selles seadmes.';
  }
  if (code === 'auth/unauthorized-domain') {
    return isEn
      ? 'This domain is not authorized for Google Sign-In yet.'
      : 'See domeen ei ole veel Google sisselogimiseks lubatud.';
  }
  return isEn
    ? 'Could not complete Google Sign-In. Your local garden data is untouched.'
    : 'Google sisselogimine ebaõnnestus. Sinu kohalikud aia andmed jäid puutumata.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !isCloudSyncAvailable);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth || !isCloudSyncAvailable) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
      },
      (err) => {
        console.warn('[KÜLV] Firebase auth observer warning:', err);
        setAuthReady(true);
      }
    );

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = useCallback(async (language: 'et' | 'en' = 'et'): Promise<boolean> => {
    if (!auth || !isCloudSyncAvailable) {
      setAuthError(
        language === 'en'
          ? 'Cloud sync is not configured in this environment.'
          : 'Pilvesünkroonimine ei ole selles keskkonnas seadistatud.'
      );
      return false;
    }

    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, language));
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    if (!auth) return;
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (error) {
      console.warn('[KÜLV] Sign-out warning:', error);
    }
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      user,
      authReady,
      isAvailable: isCloudSyncAvailable,
      isSigningIn,
      authError,
      signInWithGoogle,
      signOutUser,
      clearAuthError
    }),
    [user, authReady, isSigningIn, authError, signInWithGoogle, signOutUser, clearAuthError]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}

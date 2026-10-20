"use client";

import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { authErrorMessage } from "@/lib/firebase/auth-errors";
import { firebaseAuth, isFirebaseConfigured } from "@/lib/firebase/client";
import { ensureUserProfile } from "@/lib/firebase/users";

export type AuthUser = {
  uid: string;
  name: string;
  email: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  /** True until Firebase reports the initial auth state. */
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<AuthUser>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<AuthUser>;
  signInWithGoogle: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
  /**
   * uid to save a booking request under without a sign-in screen: the signed-in
   * user's uid, or a silent anonymous Firebase session. Anonymous users are
   * never exposed as `user`, so the site still treats them as signed out.
   */
  getRequestUid: () => Promise<string>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(u: User, fallbackName?: string): AuthUser {
  return { uid: u.uid, name: u.displayName || fallbackName || u.email?.split("@")[0] || "Parent", email: u.email ?? "" };
}

/** Wraps Firebase errors so callers can show `error.message` directly. */
async function friendly<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw new Error(authErrorMessage(err));
  }
}

/**
 * Firebase Authentication (email/password + Google).
 * Users can browse and fill the booking form signed out; sign-in is only
 * required before payment and happens inside the booking drawer.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(firebaseAuth(), (u) => {
      setUser(u && !u.isAnonymous ? toAuthUser(u) : null);
      setLoading(false);
    });
  }, []);

  const signInWithEmail = useCallback(
    (email: string, password: string) =>
      friendly(async () => {
        const { user: u } = await signInWithEmailAndPassword(firebaseAuth(), email.trim(), password);
        await ensureUserProfile(u).catch(() => undefined);
        const au = toAuthUser(u);
        setUser(au);
        return au;
      }),
    [],
  );

  const registerWithEmail = useCallback(
    (name: string, email: string, password: string) =>
      friendly(async () => {
        const { user: u } = await createUserWithEmailAndPassword(firebaseAuth(), email.trim(), password);
        await updateProfile(u, { displayName: name });
        await ensureUserProfile(u, { name });
        const au = toAuthUser(u, name);
        setUser(au);
        return au;
      }),
    [],
  );

  const signInWithGoogle = useCallback(
    () =>
      friendly(async () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        const { user: u } = await signInWithPopup(firebaseAuth(), provider);
        await ensureUserProfile(u).catch(() => undefined);
        const au = toAuthUser(u);
        setUser(au);
        return au;
      }),
    [],
  );

  const signOut = useCallback(async () => {
    if (isFirebaseConfigured) await firebaseSignOut(firebaseAuth());
    setUser(null);
  }, []);

  const getRequestUid = useCallback(async () => {
    const auth = firebaseAuth();
    if (auth.currentUser) return auth.currentUser.uid;
    const { user: u } = await signInAnonymously(auth);
    return u.uid;
  }, []);

  const value = useMemo(
    () => ({ user, loading, signInWithEmail, registerWithEmail, signInWithGoogle, signOut, getRequestUid }),
    [user, loading, signInWithEmail, registerWithEmail, signInWithGoogle, signOut, getRequestUid],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { auth, googleProvider, testConnection } from "../firebase";
import { checkIsAdminInDb, ensureUserProfile } from "../services/firestoreService";
import type { UserProfile } from "../types";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  activeViewMode: "admin" | "student";
  setActiveViewMode: (mode: "admin" | "student") => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (input: {
    displayName: string;
    email: string;
    password: string;
    studentIdNumber?: string;
    department?: string;
    phone?: string;
  }) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserState: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [activeViewMode, setActiveViewMode] = useState<"admin" | "student">("student");

  const hydrateUser = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUser(null);
      setProfile(null);
      setIsAdmin(false);
      setActiveViewMode("student");
      return;
    }

    setUser(firebaseUser);
    const adminFlag = await checkIsAdminInDb(
      firebaseUser.uid,
      firebaseUser.email,
      firebaseUser.emailVerified
    );
    setIsAdmin(adminFlag);
    setActiveViewMode(adminFlag ? "admin" : "student");

    try {
      const prof = await ensureUserProfile(
        firebaseUser.uid,
        firebaseUser.email ?? "",
        firebaseUser.displayName ?? "",
        firebaseUser.emailVerified
      );
      setProfile(prof);
    } catch (err) {
      console.error("Failed to hydrate profile:", err);
      setProfile({
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Campus User",
        email: firebaseUser.email ?? "",
        role: adminFlag ? "admin" : "student",
      });
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      await hydrateUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [hydrateUser]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
      studentIdNumber?: string;
      department?: string;
      phone?: string;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
      await updateProfile(cred.user, { displayName: input.displayName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch (err) {
        console.warn("Could not send verification email:", err);
      }
      await ensureUserProfile(
        cred.user.uid,
        cred.user.email ?? input.email.trim(),
        input.displayName.trim(),
        cred.user.emailVerified,
        {
          studentIdNumber: input.studentIdNumber,
          department: input.department,
          phone: input.phone,
        }
      );
      await hydrateUser(cred.user);
    },
    [hydrateUser]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error("You must be signed in.");
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshUserState = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    await hydrateUser(auth.currentUser);
  }, [hydrateUser]);

  const requestPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await hydrateUser(auth.currentUser);
    }
  }, [hydrateUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        authReady,
        activeViewMode,
        setActiveViewMode,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerificationEmail,
        refreshUserState,
        requestPasswordReset,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}

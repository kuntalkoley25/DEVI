"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User as FirebaseUser,
} from "firebase/auth";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import {
  getFirebaseAuth,
  mapFirebaseAuthError,
  signInWithGooglePopup,
} from "@/lib/firebase";

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  role: "customer" | "admin";
  tier: string;
  rewardPoints: number;
  memberSince: number;
  avatarUrl: string | null;
  panVerified: boolean;
  panLast4: string | null;
  addresses: Array<{
    id: string;
    fullName: string;
    phone: string;
    line1: string;
    line2?: string | null;
    city: string;
    state: string;
    pincode: string;
    isDefault: boolean;
  }>;
  stats: {
    totalOrders: number;
    activeOrders: number;
    wishlistCount: number;
    cartCount: number;
    appointmentsCount: number;
  };
}

interface AuthContextValue {
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  emailVerified: boolean;
  loading: boolean;
  cartCount: number;
  wishlistCount: number;
  refreshUser: () => Promise<void>;
  loginWithOtp: (identifier: string, otp: string) => Promise<UserProfile>;
  loginWithPassword: (identifier: string, password: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  registerAccount: (input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<UserProfile>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  loginAdmin: (identifier: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  firebaseUser: null,
  emailVerified: false,
  loading: true,
  cartCount: 0,
  wishlistCount: 0,
  refreshUser: async () => {},
  loginWithOtp: async () => {
    throw new Error("AuthProvider not mounted");
  },
  loginWithPassword: async () => {
    throw new Error("AuthProvider not mounted");
  },
  loginWithGoogle: async () => {
    throw new Error("AuthProvider not mounted");
  },
  registerAccount: async () => {
    throw new Error("AuthProvider not mounted");
  },
  sendPasswordReset: async () => {
    throw new Error("AuthProvider not mounted");
  },
  resendVerificationEmail: async () => {
    throw new Error("AuthProvider not mounted");
  },
  loginAdmin: async () => {
    throw new Error("AuthProvider not mounted");
  },
  logout: async () => {},
});

async function migrateVerifiedEmailToFirebase(email: string, password: string) {
  try {
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email, password).catch(async () => {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(cred.user).catch(() => {});
    });
  } catch {
    // Migration is best-effort and must not block an already DB-verified login
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const manualAuthInFlightRef = useRef(false);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await apiFetch<UserProfile>("/users/me");
      setUser(profile);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser && !getStoredToken() && !manualAuthInFlightRef.current) {
        try {
          const isGoogle = fbUser.providerData.some(
            (p) => p.providerId === "google.com"
          );
          if (fbUser.emailVerified || isGoogle) {
            const idToken = await fbUser.getIdToken();
            const res = await apiFetch<{ accessToken: string }>("/auth/firebase", {
              method: "POST",
              body: JSON.stringify({
                idToken,
                mode: isGoogle ? "google" : "signin",
              }),
            });
            setStoredToken(res.accessToken);
            const profile = await apiFetch<UserProfile>("/users/me");
            setUser(profile);
          }
        } catch {
          // Wait for explicit user login if backend session sync is not verified
        }
      }
    });
    return () => unsub();
  }, []);

  const loginWithOtp = async (identifier: string, otp: string) => {
    const res = await apiFetch<{ accessToken: string }>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ identifier, otp }),
    });
    setStoredToken(res.accessToken);
    const profile = await apiFetch<UserProfile>("/users/me");
    setUser(profile);
    return profile;
  };

  const loginWithPassword = async (identifier: string, password: string) => {
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes("@");
    manualAuthInFlightRef.current = true;

    try {
      if (isEmail) {
        const normalizedEmail = trimmed.toLowerCase();
        const auth = getFirebaseAuth();
        try {
          const cred = await signInWithEmailAndPassword(auth, normalizedEmail, password);
          const idToken = await cred.user.getIdToken(true);
          const res = await apiFetch<{ accessToken: string }>("/auth/firebase", {
            method: "POST",
            body: JSON.stringify({
              idToken,
              mode: "signin",
              password,
            }),
          });
          setStoredToken(res.accessToken);
          const profile = await apiFetch<UserProfile>("/users/me");
          setUser(profile);
          return profile;
        } catch (fbErr) {
          const code =
            typeof fbErr === "object" && fbErr !== null && "code" in fbErr
              ? String((fbErr as { code?: unknown }).code || "")
              : "";

          // Fallback to backend auth for existing pre-Firebase accounts (customers & admin)
          if (
            code === "auth/user-not-found" ||
            code === "auth/invalid-credential" ||
            code === "auth/wrong-password"
          ) {
            try {
              const res = await apiFetch<{
                accessToken: string;
                firebaseSyncEmail?: string | null;
              }>("/auth/login", {
                method: "POST",
                body: JSON.stringify({ identifier: normalizedEmail, password }),
              });
              setStoredToken(res.accessToken);
              const profile = await apiFetch<UserProfile>("/users/me");
              setUser(profile);
              if (res.firebaseSyncEmail) {
                void migrateVerifiedEmailToFirebase(res.firebaseSyncEmail, password);
              }
              return profile;
            } catch (apiErr) {
              throw apiErr instanceof Error
                ? apiErr
                : new Error(mapFirebaseAuthError(fbErr));
            }
          }
          throw new Error(mapFirebaseAuthError(fbErr));
        }
      }

      // 10-digit Mobile Number sign in (resolved & bcrypt-verified on backend + synced if email exists)
      const res = await apiFetch<{
        accessToken: string;
        firebaseSyncEmail?: string | null;
      }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: trimmed, password }),
      });
      setStoredToken(res.accessToken);
      const profile = await apiFetch<UserProfile>("/users/me");
      setUser(profile);
      if (res.firebaseSyncEmail) {
        void migrateVerifiedEmailToFirebase(res.firebaseSyncEmail, password);
      }
      return profile;
    } finally {
      manualAuthInFlightRef.current = false;
    }
  };

  const loginWithGoogle = async () => {
    manualAuthInFlightRef.current = true;
    try {
      const cred = await signInWithGooglePopup();
      const idToken = await cred.user.getIdToken(true);
      const res = await apiFetch<{ accessToken: string }>("/auth/firebase", {
        method: "POST",
        body: JSON.stringify({
          idToken,
          mode: "google",
          name: cred.user.displayName || undefined,
        }),
      });
      setStoredToken(res.accessToken);
      const profile = await apiFetch<UserProfile>("/users/me");
      setUser(profile);
      return profile;
    } catch (err) {
      if (typeof err === "object" && err !== null && "code" in err) {
        throw new Error(mapFirebaseAuthError(err));
      }
      throw err instanceof Error ? err : new Error("Google sign-in failed.");
    } finally {
      manualAuthInFlightRef.current = false;
    }
  };

  const registerAccount = async (input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => {
    const auth = getFirebaseAuth();
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.name.trim();
    manualAuthInFlightRef.current = true;

    let createdCred;
    try {
      createdCred = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        input.password
      );
    } catch (fbErr) {
      manualAuthInFlightRef.current = false;
      throw new Error(mapFirebaseAuthError(fbErr));
    }

    try {
      await updateProfile(createdCred.user, { displayName: cleanName }).catch(
        () => {}
      );
      await sendEmailVerification(createdCred.user).catch(() => {});

      const idToken = await createdCred.user.getIdToken(true);
      const res = await apiFetch<{ accessToken: string }>("/auth/firebase", {
        method: "POST",
        body: JSON.stringify({
          idToken,
          mode: "register",
          name: cleanName,
          phone: input.phone,
          password: input.password,
        }),
      });
      setStoredToken(res.accessToken);
      const profile = await apiFetch<UserProfile>("/users/me");
      setUser(profile);
      return profile;
    } catch (backendErr) {
      // Prevent orphan Firebase Auth records if DB validation/uniqueness rejects registration
      await createdCred.user.delete().catch(() => {});
      throw backendErr instanceof Error
        ? backendErr
        : new Error("Could not create account.");
    } finally {
      manualAuthInFlightRef.current = false;
    }
  };

  const sendPasswordReset = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      throw new Error("Please enter a valid email address to reset your password.");
    }
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), cleanEmail);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const resendVerificationEmail = async () => {
    const current = getFirebaseAuth().currentUser;
    if (!current) {
      throw new Error("Please sign in with email first to resend verification.");
    }
    try {
      await sendEmailVerification(current);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  };

  const loginAdmin = async (identifier: string, password: string) => {
    const res = await apiFetch<{ accessToken: string }>("/auth/admin-login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.accessToken);
    const profile = await apiFetch<UserProfile>("/users/me");
    setUser(profile);
    return profile;
  };

  const logout = async () => {
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        emailVerified: Boolean(firebaseUser?.emailVerified),
        loading,
        cartCount: user?.stats?.cartCount ?? 0,
        wishlistCount: user?.stats?.wishlistCount ?? 0,
        refreshUser,
        loginWithOtp,
        loginWithPassword,
        loginWithGoogle,
        registerAccount,
        sendPasswordReset,
        resendVerificationEmail,
        loginAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";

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
  loading: boolean;
  cartCount: number;
  wishlistCount: number;
  refreshUser: () => Promise<void>;
  loginWithOtp: (identifier: string, otp: string) => Promise<UserProfile>;
  loginWithPassword: (identifier: string, password: string) => Promise<UserProfile>;
  registerAccount: (input: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }) => Promise<UserProfile>;
  loginAdmin: (identifier: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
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
  registerAccount: async () => {
    throw new Error("AuthProvider not mounted");
  },
  loginAdmin: async () => {
    throw new Error("AuthProvider not mounted");
  },
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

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
    refreshUser();
  }, [refreshUser]);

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
    const res = await apiFetch<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(res.accessToken);
    const profile = await apiFetch<UserProfile>("/users/me");
    setUser(profile);
    return profile;
  };

  const registerAccount = async (input: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }) => {
    const res = await apiFetch<{ accessToken: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setStoredToken(res.accessToken);
    const profile = await apiFetch<UserProfile>("/users/me");
    setUser(profile);
    return profile;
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
    setStoredToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        cartCount: user?.stats?.cartCount ?? 0,
        wishlistCount: user?.stats?.wishlistCount ?? 0,
        refreshUser,
        loginWithOtp,
        loginWithPassword,
        registerAccount,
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

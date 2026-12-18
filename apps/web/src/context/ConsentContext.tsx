"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface PrivacyConsentState {
  essential: true;
  analytics: boolean;
  sessionReplay: boolean;
  marketing: boolean;
  updatedAt: string | null;
}

const DEFAULT_CONSENT: PrivacyConsentState = {
  essential: true,
  analytics: false,
  sessionReplay: false,
  marketing: false,
  updatedAt: null,
};

const STORAGE_KEY = "devi_privacy_consent_v1";

interface ConsentContextValue {
  consent: PrivacyConsentState;
  hasDecided: boolean;
  preferencesOpen: boolean;
  openPreferences: () => void;
  closePreferences: () => void;
  acceptAll: () => void;
  rejectNonEssential: () => void;
  savePreferences: (prefs: {
    analytics: boolean;
    sessionReplay: boolean;
    marketing: boolean;
  }) => void;
}

const ConsentContext = createContext<ConsentContextValue>({
  consent: DEFAULT_CONSENT,
  hasDecided: true,
  preferencesOpen: false,
  openPreferences: () => {},
  closePreferences: () => {},
  acceptAll: () => {},
  rejectNonEssential: () => {},
  savePreferences: () => {},
});

function persistConsent(next: PrivacyConsentState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    const encoded = encodeURIComponent(
      JSON.stringify({
        a: next.analytics ? 1 : 0,
        r: next.sessionReplay ? 1 : 0,
        m: next.marketing ? 1 : 0,
      })
    );
    document.cookie = `devi_consent=${encoded}; Path=/; Max-Age=15552000; SameSite=Lax`;
  } catch {
    // Ignore storage quota errors
  }
}

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [consent, setConsent] = useState<PrivacyConsentState>(DEFAULT_CONSENT);
  const [hasDecided, setHasDecided] = useState(true);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PrivacyConsentState>;
        setConsent({
          essential: true,
          analytics: Boolean(parsed.analytics),
          sessionReplay: Boolean(parsed.sessionReplay),
          marketing: Boolean(parsed.marketing),
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        });
        setHasDecided(true);
      } else {
        setHasDecided(false);
      }
    } catch {
      setHasDecided(false);
    }
  }, []);

  const commit = useCallback(
    (prefs: { analytics: boolean; sessionReplay: boolean; marketing: boolean }) => {
      const next: PrivacyConsentState = {
        essential: true,
        analytics: prefs.analytics,
        sessionReplay: prefs.sessionReplay,
        marketing: prefs.marketing,
        updatedAt: new Date().toISOString(),
      };
      setConsent(next);
      setHasDecided(true);
      setPreferencesOpen(false);
      persistConsent(next);
    },
    []
  );

  const acceptAll = useCallback(() => {
    commit({ analytics: true, sessionReplay: true, marketing: true });
  }, [commit]);

  const rejectNonEssential = useCallback(() => {
    commit({ analytics: false, sessionReplay: false, marketing: false });
  }, [commit]);

  return (
    <ConsentContext.Provider
      value={{
        consent,
        hasDecided,
        preferencesOpen,
        openPreferences: () => setPreferencesOpen(true),
        closePreferences: () => setPreferencesOpen(false),
        acceptAll,
        rejectNonEssential,
        savePreferences: commit,
      }}
    >
      {children}
    </ConsentContext.Provider>
  );
}

export function usePrivacyConsent() {
  return useContext(ConsentContext);
}

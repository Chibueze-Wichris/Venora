"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ApiError } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Session } from "@/lib/api/types";

type SessionState = {
  session: Session | null;
  loading: boolean;
  error: ApiError | null;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<SessionState>({
  session: null,
  loading: true,
  error: null,
  refresh: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const next = await endpoints.session();
      setSession(next);
      setError(null);
    } catch (cause) {
      // A 401 is a normal state for a public visitor, not an error to show.
      if (cause instanceof ApiError && cause.status === 401) {
        setSession(null);
        setError(null);
      } else {
        setSession(null);
        setError(cause instanceof ApiError ? cause : null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ session, loading, error, refresh }),
    [session, loading, error, refresh],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

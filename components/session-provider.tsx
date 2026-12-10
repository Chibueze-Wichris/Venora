"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { ApiError, clearSessionCookie, setTokenGetter } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Session } from "@/lib/api/types";
import { devIdentityAllowed } from "@/lib/dev-auth";
import { supabaseBrowser } from "@/lib/supabase/browser";

type SessionState = {
  session: Session | null;
  loading: boolean;
  error: ApiError | null;
  refresh: () => Promise<void>;
  /** True only where the dev identity switcher is safe to render. */
  devIdentity: boolean;
  /** Supabase is configured, so real email sign-in is available. */
  realAuth: boolean;
};

const SessionContext = createContext<SessionState>({
  session: null,
  loading: true,
  error: null,
  refresh: async () => {},
  devIdentity: false,
  realAuth: false,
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

  /**
   * Teach the API client how to get a token before the first request.
   *
   * This runs in an effect rather than during render because the Supabase
   * client touches `document`/`localStorage` and this provider is also used
   * during server render. `refresh()` is called after it resolves, so the first
   * session read already carries the Authorization header.
   */
  useEffect(() => {
    const supabase = supabaseBrowser();
    if (!supabase) {
      setTokenGetter(null);
      void refresh();
      return;
    }

    setTokenGetter(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    });

    void refresh();

    // Keep the API's view of the session in step with Supabase's: a refresh
    // replaces the access token, and a sign-out must clear the mirrored cookie.
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        clearSessionCookie();
        setSession(null);
        return;
      }
      if (event === "TOKEN_REFRESHED" || event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        void refresh();
      }
    });

    return () => listener.subscription.unsubscribe();
  }, [refresh]);

  // Resolved after mount: both checks read `window`, which does not exist during
  // server render. Until then the switcher is absent, never flashed.
  const [devIdentity, setDevIdentity] = useState(false);
  useEffect(() => {
    setDevIdentity(devIdentityAllowed());
  }, []);

  const value = useMemo(
    () => ({ session, loading, error, refresh, devIdentity, realAuth: Boolean(supabaseBrowser()) }),
    [session, loading, error, refresh, devIdentity],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

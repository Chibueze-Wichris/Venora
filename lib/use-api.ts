"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, ERROR_COPY } from "./api/client";

type State<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: T; error: null }
  | { status: "error"; data: null; error: ApiError };

/**
 * A small fetch hook with the three states the design brief requires:
 * loading, ready, error. No suspense, no cache indirection — the app is small
 * enough that predictable beats clever, and an honest loading state is a
 * product requirement, not an implementation detail.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ status: "loading", data: null, error: null });
  const [nonce, setNonce] = useState(0);
  const mounted = useRef(true);

  const retry = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    setState({ status: "loading", data: null, error: null });
    fetcher().then(
      (data) => {
        if (mounted.current) setState({ status: "ready", data, error: null });
      },
      (error: unknown) => {
        if (!mounted.current) return;
        if ((error as Error)?.name === "AbortError") return;
        setState({
          status: "error",
          data: null,
          error:
            error instanceof ApiError
              ? error
              : new ApiError(0, "unknown", "Something went wrong."),
        });
      },
    );
    return () => {
      mounted.current = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  return { ...state, retry };
}

export function errorMessage(error: ApiError | null | undefined): string {
  if (!error) return "";
  return ERROR_COPY[error.code] ?? error.message;
}

/**
 * The only way the app speaks to the API.
 *
 * - Every request is same-origin (`/api/...`); the Next server rewrites it to
 *   FastAPI. No CORS, no second cookie domain.
 * - Failures always become `ApiError` with a machine-readable `code`, so a
 *   component can say something specific ("this quote has expired") instead of
 *   printing a status number.
 * - In dev-auth mode the browser sends the dev identity headers. In JWT mode it
 *   sends the Supabase access token as `Authorization: Bearer …`, which the API
 *   verifies against JWKS. The token is also mirrored into a readable cookie so
 *   that Next.js server components can read it — the API never trusts either
 *   on its own.
 */

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  /** True when the API says "you are not signed in". */
  get isAuth() {
    return this.status === 401;
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type RequestOptions = {
  method?: Method;
  body?: unknown;
  /** Cookies are only needed for session calls; others are public reads. */
  credentials?: RequestCredentials;
  signal?: AbortSignal;
};

const isDevAuth =
  process.env.NEXT_PUBLIC_VENORA_AUTH_MODE === "dev" ||
  process.env.NODE_ENV !== "production";

/** Cookie the browser writes so server components see the same session. */
export const TOKEN_COOKIE = "venora_at";

type TokenGetter = () => Promise<string | null>;

let tokenGetter: TokenGetter | null = null;
let cachedToken: { value: string; at: number } | null = null;

/**
 * Registers how to obtain the Supabase access token.
 *
 * Injected by the session provider rather than imported here, because the
 * Supabase client is browser-only and this module is used during server render
 * too. Cached for a minute: `getSession()` is cheap but not free, and a token
 * valid for an hour does not need re-reading on every click.
 */
export function setTokenGetter(getter: TokenGetter | null) {
  tokenGetter = getter;
  cachedToken = null;
}

async function authHeaders(): Promise<Record<string, string>> {
  if (!tokenGetter) return {};
  const now = Date.now();
  if (cachedToken && now - cachedToken.at < 60_000) {
    return { Authorization: `Bearer ${cachedToken.value}` };
  }
  try {
    const token = await tokenGetter();
    if (!token) {
      cachedToken = null;
      return {};
    }
    cachedToken = { value: token, at: now };
    // Mirrored for server components. Readable (not httpOnly) on purpose: the
    // client owns the session, and nothing trusts this over the signature.
    document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; path=/; max-age=3600; samesite=lax${
      location.protocol === "https:" ? "; secure" : ""
    }`;
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

export function clearSessionCookie() {
  if (typeof document === "undefined") return;
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

/** Dev identity from localStorage, so the demo can switch roles without email. */
function devHeaders(): Record<string, string> {
  if (!isDevAuth || typeof window === "undefined") return {};
  const email = window.localStorage.getItem("venora:dev-user");
  const role = window.localStorage.getItem("venora:dev-role");
  const headers: Record<string, string> = {};
  if (email) headers["X-Dev-User"] = email;
  if (role) headers["X-Dev-Role"] = role;
  return headers;
}

export function setDevIdentity(email: string, role?: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem("venora:dev-user", email);
  if (role) window.localStorage.setItem("venora:dev-role", role);
  else window.localStorage.removeItem("venora:dev-role");
}

export function clearDevIdentity() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem("venora:dev-user");
  window.localStorage.removeItem("venora:dev-role");
}

export function currentDevIdentity(): { email: string | null; role: string | null } {
  if (typeof window === "undefined") return { email: null, role: null };
  return {
    email: window.localStorage.getItem("venora:dev-user"),
    role: window.localStorage.getItem("venora:dev-role"),
  };
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, credentials = "same-origin", signal } = options;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...devHeaders(),
    ...(await authHeaders()),
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      credentials,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch (error) {
    if ((error as Error)?.name === "AbortError") throw error;
    throw new ApiError(
      0,
      "network",
      "We couldn't reach Venora. Check your connection and try again.",
    );
  }

  if (response.status === 204) return undefined as T;

  if (response.status === 401) {
    cachedToken = null;
    clearSessionCookie();
  }

  const text = await response.text();
  const parsed = text ? safeJson(text) : null;

  if (!response.ok) {
    const detail = (parsed as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)
      ?.error;
    throw new ApiError(
      response.status,
      detail?.code ?? "unknown",
      detail?.message ?? "Something went wrong. Please try again.",
      detail?.fields,
    );
  }

  return parsed as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: "PUT", body }),
  del: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

/** Human-readable fallback copy for the codes the API is known to send. */
export const ERROR_COPY: Record<string, string> = {
  network: "We couldn't reach Venora. Check your connection and try again.",
  unauthorised: "Your session has ended. Sign in again to continue.",
  // The server cannot verify sessions at all. Deliberately not "sign in again":
  // signing in cannot help, and the session is still valid.
  auth_not_configured:
    "Venora can't check sign-ins on this deployment yet. The team has been notified — your session is still valid.",
  forbidden: "You don't have access to that.",
  not_found: "We couldn't find that. It may have been removed.",
  onboarding_required: "Add your company details first — it takes one step.",
  quote_expired: "That quote has expired. Ask the venue to refresh it.",
  quote_not_open: "That quote is no longer open.",
  already_booked: "This quote has already been booked.",
  date_passed: "That event date has already passed.",
  illegal_transition: "That isn't possible from the current state.",
  checklist_incomplete: "Verification needs all five checks first.",
};

/** @type {import('next').NextConfig} */
const apiOrigin = process.env.VENORA_API_ORIGIN ?? "http://127.0.0.1:8000";

/**
 * True when this build is a deployment.
 *
 * Vercel sets VERCEL_* at build time, so this is decided when the bundle is
 * compiled and cannot be flipped by a visitor.
 */
const isDeployed = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

/**
 * A deployed build never *offers* the dev identity switcher.
 *
 * `lib/dev-auth.ts` checks the hostname at runtime, but that guard ships in the
 * bundle. This inlines a build-time flag as well, so on Vercel the check is the
 * constant "1" before any hostname is consulted — a runtime hole cannot expose
 * the control. Verified against a VERCEL=1 build: the switcher stays unmounted.
 *
 * The demo emails themselves remain in the bundle: the local-mode branch of the
 * login page references them, and a static export cannot drop dead code inside
 * a component. That is acceptable here and not pretended otherwise — those
 * addresses are seeded demo accounts, and knowing them grants nothing without
 * the password and the API's refusal to honour dev headers on a deployment.
 */
const publicEnv = {
  NEXT_PUBLIC_VENORA_DEPLOYED: isDeployed ? "1" : "",
};

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  env: publicEnv,

  /**
   * One origin. The browser only ever calls this deployment; `/api/*` is
   * proxied to FastAPI here, server-side. Consequences, all deliberate:
   *
   * - no CORS, because there is no cross-origin request;
   * - the session cookie is first-party, so Safari's third-party cookie
   *   blocking and ITP cannot silently log people out;
   * - the API's own docs and paths stay off the public host; only `/api` is
   *   forwarded.
   */
  async rewrites() {
    // On a deployment, /api/* is not proxied by Next at all: the Vercel
    // Services rewrite in the repository-root vercel.json sends it to the
    // FastAPI service before the request ever reaches this app, and that
    // service serves the same paths. Adding a second rewrite here would shadow
    // the platform route.
    if (isDeployed) {
      return [];
    }
    return [
      {
        source: "/api/:path*",
        destination: `${apiOrigin}/:path*`,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};

export default nextConfig;

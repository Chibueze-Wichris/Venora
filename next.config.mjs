/** @type {import('next').NextConfig} */
const apiOrigin = process.env.VENORA_API_ORIGIN ?? "http://127.0.0.1:8000";

/**
 * True when this build is a deployment.
 *
 * Vercel sets VERCEL_* at build time, so this is decided when the bundle is
 * compiled and cannot be flipped by a visitor.
 */
const isDeployed = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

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
    // On a deployment this proxy only exists if an upstream API was actually
    // configured. Rewriting to 127.0.0.1 there is a silent black hole that
    // turns every data page into an empty state; with no rewrite the failure
    // names the missing variable instead of pretending there is no data.
    if (isDeployed && !process.env.VENORA_API_ORIGIN) {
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

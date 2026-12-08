/** @type {import('next').NextConfig} */
const apiOrigin = process.env.VENORA_API_ORIGIN ?? "http://127.0.0.1:8000";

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
   * - the API's own docs and paths stay off the public host — only the
   *   `/api` prefix is forwarded.
   */
  async rewrites() {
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

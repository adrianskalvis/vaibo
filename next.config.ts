import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  // The floating dev indicator covered the mobile bottom bar (BACKLOG 14).
  devIndicators: false,
  async headers() {
    return [
      // /compilo-runner (Compilo smilškaste) sūta savas galvenes no app/compilo-runner/route.ts.
      { source: "/:path((?!compilo-runner).*)", headers: securityHeaders(process.env.NEXT_PUBLIC_SUPABASE_URL, isDev) },
      // Smilškastei ir tukša izcelsme, tāpēc Pyodide un PHP failiem vajag CORS. Faili ir publiski un bez sīkdatnēm.
      {
        source: "/compilo-vendor/:path*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          { key: "Cache-Control", value: "public, max-age=604800" },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "elsqsvmolqmyyruogkau.supabase.co" },
    ],
  },
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

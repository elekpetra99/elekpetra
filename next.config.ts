import type { NextConfig } from "next";

// Content-versioned static images (?v=N in src) — allow browsers to keep
// them without revalidating on every visit. Swap rule: always bump ?v= when
// changing image content.
const nextConfig: NextConfig = {
  // Preview deployments are public read-only mirrors of the site: the admin
  // editor and every /api/admin/* route are disabled there (see middleware).
  // Inlined at build time — on Vercel, VERCEL_ENV is "preview" for every
  // non-production deployment and "production" for main.
  env: {
    NEXT_PUBLIC_ADMIN_DISABLED: process.env.VERCEL_ENV === "preview" ? "1" : "",
  },
  // sharp is a native module used by the admin upload route; keep it out of the
  // server bundle so Vercel traces the real binary.
  serverExternalPackages: ["sharp"],
  async headers() {
    return [
      {
        source: "/:name.jpg",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
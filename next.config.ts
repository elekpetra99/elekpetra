import type { NextConfig } from "next";

// Baseline security headers on every response. The CSP keeps the origins the
// page legitimately needs:
// - i.ytimg.com: YouTube video thumbnails (the facades in Videos.tsx)
// - www.youtube-nocookie.com: the embed only mounts after a click
// - 'self' in frame-src: the admin editor's draft preview iframe
// - api.web3forms.com in connect-src: the contact form POST (Contact.tsx)
// - blob:/data: in img-src: admin upload previews (URL.createObjectURL)
// - 'unsafe-inline' in script-src/style-src: Next's inlined bootstrap/JSON-LD
//   and React's inline style attributes
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Same-origin framing only: no other site may frame the page (clickjacking),
  // while the admin editor's own draft preview iframe (/?draft=1) still works.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "img-src 'self' data: blob: https://i.ytimg.com",
      "font-src 'self'",
      "frame-src 'self' https://www.youtube-nocookie.com",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'",
      "connect-src 'self' https://api.web3forms.com",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; "),
  },
];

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
    // Preview deployments carry the existing admin-disabled flag; keep them
    // out of search indexes at the header level too.
    const preview =
      process.env.VERCEL_ENV === "preview" ||
      process.env.NEXT_PUBLIC_ADMIN_DISABLED === "1";
    return [
      ...(preview
        ? [
            {
              source: "/(.*)",
              headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
            },
          ]
        : []),
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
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

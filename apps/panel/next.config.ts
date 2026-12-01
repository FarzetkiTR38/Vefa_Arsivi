import type { NextConfig } from "next";

const basliklar = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

export default {
  transpilePackages: ["@vefa/core", "@vefa/db"],
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  headers: () => Promise.resolve([{ source: "/:path*", headers: basliklar }]),
} satisfies NextConfig;

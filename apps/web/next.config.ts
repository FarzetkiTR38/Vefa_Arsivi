import type { NextConfig } from "next";

export default {
  output: "export",
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  transpilePackages: ["@vefa/core", "@vefa/bundle", "@vefa/tokens"],
} satisfies NextConfig;

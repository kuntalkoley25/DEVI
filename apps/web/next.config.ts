import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ];
  },
  async rewrites() {
    const explicitApiBase =
      process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;
    const apiBase =
      explicitApiBase ||
      (process.env.NODE_ENV !== "production" ? "http://localhost:4000" : "");

    if (!apiBase) {
      return [];
    }

    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiBase}/api/v1/:path*`,
      },
      {
        source: "/images/:path*",
        destination: `${apiBase}/images/:path*`,
      },
    ];
  },
};

export default nextConfig;

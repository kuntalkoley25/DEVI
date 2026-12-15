import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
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

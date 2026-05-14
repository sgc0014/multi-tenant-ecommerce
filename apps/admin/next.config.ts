import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@saas/ui", "@saas/db", "@saas/validators", "@saas/config"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
};

export default nextConfig;

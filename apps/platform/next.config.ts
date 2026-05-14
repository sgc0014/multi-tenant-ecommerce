import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  transpilePackages: ["@saas/ui", "@saas/db", "@saas/config"],
};
export default nextConfig;

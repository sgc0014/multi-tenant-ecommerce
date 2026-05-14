import { Redis } from "@upstash/redis";
import { CACHE_TTL } from "@saas/config";

export const redis = new Redis({
  url: process.env["UPSTASH_REDIS_REST_URL"]!,
  token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
});

export async function invalidate(...keys: string[]) {
  if (keys.length === 0) return;
  await redis.del(...keys);
}

export const cacheKeys = {
  product: (tenantId: string, slug: string) => `product:${tenantId}:${slug}`,
  productList: (tenantId: string, params: string) => `products:${tenantId}:${params}`,
  categories: (tenantId: string) => `categories:${tenantId}`,
  storeTheme: (tenantId: string) => `theme:${tenantId}`,
  storeSettings: (tenantId: string) => `settings:${tenantId}`,
};

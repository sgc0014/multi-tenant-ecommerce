import { Redis } from "@upstash/redis";
import { CACHE_TTL } from "@saas/config";

export const redis = new Redis({
  url: process.env["UPSTASH_REDIS_REST_URL"]!,
  token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
});

// ──────────────────────────────────────────────────────────────
// Typed cache helpers
// ──────────────────────────────────────────────────────────────

export async function getOrSet<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttl: number = CACHE_TTL.CATALOG
): Promise<T> {
  const cached = await redis.get<T>(key);
  if (cached !== null) return cached;

  const fresh = await fetcher();
  await redis.set(key, fresh, { ex: ttl });
  return fresh;
}

export async function invalidate(...keys: string[]) {
  if (keys.length === 0) return;
  await redis.del(...keys);
}

// Cache key builders
export const cacheKeys = {
  tenant: (slug: string) => `tenant:slug:${slug}`,
  tenantDomain: (domain: string) => `tenant:domain:${domain}`,
  tenantById: (id: string) => `tenant:id:${id}`,
  productList: (tenantId: string, params: string) => `products:${tenantId}:${params}`,
  product: (tenantId: string, slug: string) => `product:${tenantId}:${slug}`,
  categories: (tenantId: string) => `categories:${tenantId}`,
  storeTheme: (tenantId: string) => `theme:${tenantId}`,
  storeSettings: (tenantId: string) => `settings:${tenantId}`,
  cart: (sessionId: string) => `cart:${sessionId}`,
  analytics: (tenantId: string, period: string) => `analytics:${tenantId}:${period}`,
};

// ──────────────────────────────────────────────────────────────
// Tenant caching helpers
// ──────────────────────────────────────────────────────────────

export async function cacheTenant(tenant: {
  id: string;
  slug: string;
  status: string;
}) {
  await redis.set(cacheKeys.tenant(tenant.slug), tenant, { ex: CACHE_TTL.TENANT });
  await redis.set(cacheKeys.tenantById(tenant.id), tenant, { ex: CACHE_TTL.TENANT });
}

export async function cacheTenantDomain(
  domain: string,
  data: { tenantId: string; tenantSlug: string; status: string }
) {
  await redis.set(cacheKeys.tenantDomain(domain), data, { ex: CACHE_TTL.TENANT });
}

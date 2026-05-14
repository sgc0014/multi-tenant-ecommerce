import { NextRequest, NextResponse } from "next/server";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

const redis = new Redis({
  url: process.env["UPSTASH_REDIS_REST_URL"]!,
  token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
});

const APP_DOMAIN = process.env["NEXT_PUBLIC_APP_DOMAIN"] ?? "yoursaas.com";

// Rate limiter: 500 req/min per IP for storefront
const storefrontLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(500, "60 s"),
  prefix: "ratelimit:storefront",
});

// Rate limiter: 10 req/min for checkout & auth
const strictLimiter = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "60 s"),
  prefix: "ratelimit:strict",
});

/**
 * Resolves tenantId from hostname.
 * Checks:
 *  1. Subdomain: {slug}.yoursaas.com → looks up in Redis cache
 *  2. Custom domain → looks up in Redis domain→tenantId map
 *
 * Returns { tenantId, tenantSlug } or null if unknown.
 */
async function resolveTenant(
  hostname: string
): Promise<{ tenantId: string; tenantSlug: string } | null> {
  // Strip port for local dev
  const host = hostname.split(":")[0] ?? hostname;

  // Check subdomain pattern
  if (host.endsWith(`.${APP_DOMAIN}`)) {
    const slug = host.replace(`.${APP_DOMAIN}`, "");
    if (!slug || slug === "www" || slug === "app" || slug === "admin") return null;

    // Cache key: tenant:slug:{slug}
    const cached = await redis.get<{ id: string; slug: string; status: string }>(
      `tenant:slug:${slug}`
    );

    if (cached) {
      if (cached.status !== "ACTIVE") return null;
      return { tenantId: cached.id, tenantSlug: cached.slug };
    }

    // Cache miss → will be resolved in the route handler and cached there
    // Return tentative slug; route handler validates against DB
    return { tenantId: "__pending__", tenantSlug: slug };
  }

  // Check custom domain map: tenant:domain:{host}
  const domainEntry = await redis.get<{ tenantId: string; tenantSlug: string; status: string }>(
    `tenant:domain:${host}`
  );

  if (domainEntry) {
    if (domainEntry.status !== "ACTIVE") return null;
    return { tenantId: domainEntry.tenantId, tenantSlug: domainEntry.tenantSlug };
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get("host") ?? "";

  // ── Skip static assets & Next internals ─────────────────────
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/health") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // ── Rate limiting ────────────────────────────────────────────
  const ip = request.ip ?? request.headers.get("x-forwarded-for") ?? "anonymous";

  const isStrictPath =
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/api/checkout");

  const limiter = isStrictPath ? strictLimiter : storefrontLimiter;
  const { success: rateLimitOk } = await limiter.limit(ip);

  if (!rateLimitOk) {
    return new NextResponse(JSON.stringify({ error: "Too many requests" }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  }

  // ── Tenant resolution ────────────────────────────────────────
  const tenant = await resolveTenant(hostname);

  if (!tenant) {
    // Unknown host → return 404
    return new NextResponse("Store not found", { status: 404 });
  }

  // ── Inject tenant context into headers ──────────────────────
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-tenant-id", tenant.tenantId);
  requestHeaders.set("x-tenant-slug", tenant.tenantSlug);
  requestHeaders.set("x-forwarded-host", hostname);

  // Pass through with augmented headers
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: [
    // Match all routes except static files
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};

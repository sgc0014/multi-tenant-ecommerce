import { PrismaClient } from "@prisma/client";

// ──────────────────────────────────────────────────────────────
// Prisma singleton (prevents connection pool exhaustion in dev)
// ──────────────────────────────────────────────────────────────

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

// ──────────────────────────────────────────────────────────────
// Tenant-scoped Prisma client
// Wraps every query with automatic tenantId filter via
// Prisma middleware to prevent cross-tenant data leaks.
// ──────────────────────────────────────────────────────────────

// Models that require tenant scoping
const TENANT_SCOPED_MODELS = [
  "Store",
  "StoreSetting",
  "StoreTheme",
  "Domain",
  "User",
  "Product",
  "ProductImage",
  "ProductVariant",
  "ProductAttribute",
  "ProductTag",
  "Category",
  "Order",
  "OrderItem",
  "OrderEvent",
  "OrderRefund",
  "Customer",
  "CustomerAddress",
  "WishlistItem",
  "Coupon",
  "Review",
  "ShippingZone",
  "TaxRule",
  "Webhook",
  "EmailTemplate",
  "AnalyticsEvent",
  "Announcement",
] as const;

type TenantScopedModel = (typeof TENANT_SCOPED_MODELS)[number];

function isTenantScoped(model: string): model is TenantScopedModel {
  return TENANT_SCOPED_MODELS.includes(model as TenantScopedModel);
}

/**
 * Creates a tenant-isolated Prisma client.
 * All read/write operations on tenant-scoped models
 * are automatically filtered by tenantId.
 *
 * SECURITY: Never bypass this wrapper in application code.
 */
export function createTenantPrisma(tenantId: string) {
  const client = new PrismaClient();

  // Inject tenantId on writes
  client.$use(async (params, next) => {
    if (!params.model || !isTenantScoped(params.model)) {
      return next(params);
    }

    // Inject on create
    if (params.action === "create") {
      params.args.data = { ...params.args.data, tenantId };
    }

    // Inject on createMany
    if (params.action === "createMany" && params.args.data) {
      if (Array.isArray(params.args.data)) {
        params.args.data = params.args.data.map((d: Record<string, unknown>) => ({
          ...d,
          tenantId,
        }));
      }
    }

    // Filter on reads and deletes
    if (
      ["findUnique", "findFirst", "findMany", "count", "aggregate", "groupBy"].includes(
        params.action
      )
    ) {
      params.args.where = { ...params.args.where, tenantId };
    }

    // Filter on updates
    if (["update", "updateMany", "upsert", "delete", "deleteMany"].includes(params.action)) {
      params.args.where = { ...params.args.where, tenantId };
    }

    return next(params);
  });

  return client;
}

// Re-export all Prisma types
export * from "@prisma/client";
export { Prisma } from "@prisma/client";

import { initTRPC, TRPCError } from "@trpc/server";
import { type CreateNextContextOptions } from "@trpc/server/adapters/next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma, createTenantPrisma } from "@saas/db";
import superjson from "superjson";
import { ZodError } from "zod";
import { tenantLogger } from "@/lib/logger";
import { redis } from "@/lib/redis";

// ──────────────────────────────────────────────────────────────
// Context creation — called for every tRPC request
// ──────────────────────────────────────────────────────────────

export async function createTRPCContext(opts: CreateNextContextOptions) {
  const { req, res } = opts;
  const session = await getServerSession(req, res, authOptions);

  // Tenant from middleware-injected headers (server components)
  // or from session (API routes)
  const headerTenantId = req.headers["x-tenant-id"] as string | undefined;
  const headerTenantSlug = req.headers["x-tenant-slug"] as string | undefined;

  const tenantId = session?.user?.tenantId ?? headerTenantId;
  const tenantSlug = session?.user?.tenantSlug ?? headerTenantSlug;

  // Create tenant-scoped prisma only if we have a tenantId
  const tenantDb = tenantId ? createTenantPrisma(tenantId) : null;

  return {
    session,
    db: prisma,
    tenantDb,
    tenantId,
    tenantSlug,
    redis,
    req,
    res,
  };
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

// ──────────────────────────────────────────────────────────────
// tRPC initialisation
// ──────────────────────────────────────────────────────────────

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

// ──────────────────────────────────────────────────────────────
// Middlewares
// ──────────────────────────────────────────────────────────────

/** Ensures a valid user session */
const enforceAuth = t.middleware(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { ...ctx, session: ctx.session } });
});

/** Ensures tenantId is present and tenant is active */
const enforceTenant = t.middleware(async ({ ctx, next }) => {
  if (!ctx.tenantId || ctx.tenantId === "__pending__") {
    throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
  }

  // Validate tenant exists and is ACTIVE
  const tenant = await ctx.db.tenant.findUnique({
    where: { id: ctx.tenantId },
    select: { id: true, status: true, slug: true },
  });

  if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
  if (tenant.status === "SUSPENDED") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Store suspended" });
  }

  return next({
    ctx: {
      ...ctx,
      tenantId: ctx.tenantId,
      tenantSlug: ctx.tenantSlug ?? tenant.slug,
    },
  });
});

/** Combines auth + tenant validation */
const enforceAuthWithTenant = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  // SECURITY: Always use tenantId from session, never trust client headers
  const tenantId = ctx.session.user.tenantId;

  const tenant = await ctx.db.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, status: true, slug: true },
  });

  if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
  if (tenant.status === "SUSPENDED") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Store suspended" });
  }

  const log = tenantLogger(tenantId);

  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
      tenantId,
      tenantSlug: tenant.slug,
      tenantDb: createTenantPrisma(tenantId),
      log,
    },
  });
});

/** Owner/admin only */
const enforceAdmin = enforceAuthWithTenant.unstable_pipe(({ ctx, next }) => {
  const role = ctx.session.user.role;
  if (role !== "OWNER" && role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

/** Owner only */
const enforceOwner = enforceAuthWithTenant.unstable_pipe(({ ctx, next }) => {
  if (ctx.session.user.role !== "OWNER") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
  }
  return next({ ctx });
});

// ──────────────────────────────────────────────────────────────
// Exported procedure builders
// ──────────────────────────────────────────────────────────────

export const router = t.router;
export const mergeRouters = t.mergeRouters;
export const middleware = t.middleware;

/** Public — no auth required. Tenant context injected from headers. */
export const publicProcedure = t.procedure.use(enforceTenant);

/** Requires authentication */
export const protectedProcedure = t.procedure.use(enforceAuthWithTenant);

/** Requires OWNER or ADMIN role */
export const adminProcedure = t.procedure.use(enforceAdmin);

/** Requires OWNER role */
export const ownerProcedure = t.procedure.use(enforceOwner);

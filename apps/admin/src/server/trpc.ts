import { initTRPC, TRPCError } from "@trpc/server";
import { type CreateNextContextOptions } from "@trpc/server/adapters/next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma, createTenantPrisma } from "@saas/db";
import superjson from "superjson";
import { ZodError } from "zod";
import { redis } from "@/lib/redis";

// ──────────────────────────────────────────────────────────────
// Context
// ──────────────────────────────────────────────────────────────

export async function createTRPCContext(opts: CreateNextContextOptions) {
  const { req, res } = opts;
  const session = await getServerSession(req, res, authOptions);

  const tenantId = session?.user?.tenantId;
  const tenantDb = tenantId ? createTenantPrisma(tenantId) : null;

  return { session, db: prisma, tenantDb, tenantId, redis, req, res };
}

export type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

// ──────────────────────────────────────────────────────────────
// tRPC init
// ──────────────────────────────────────────────────────────────

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      data: {
        ...shape.data,
        zodError: error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

// ──────────────────────────────────────────────────────────────
// Middlewares
// ──────────────────────────────────────────────────────────────

const enforceAdmin = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session?.user) throw new TRPCError({ code: "UNAUTHORIZED" });

  const tenantId = ctx.session.user.tenantId;
  const tenant = await ctx.db.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, status: true, slug: true },
  });

  if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Tenant not found" });
  if (tenant.status === "SUSPENDED") throw new TRPCError({ code: "FORBIDDEN", message: "Store suspended" });

  const role = ctx.session.user.role;
  if (!["OWNER", "ADMIN", "STAFF"].includes(role)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }

  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
      tenantId,
      tenantSlug: tenant.slug,
      tenantDb: createTenantPrisma(tenantId),
    },
  });
});

const enforceOwner = t.middleware(async ({ ctx, next }) => {
  if (!ctx.session?.user) throw new TRPCError({ code: "UNAUTHORIZED" });

  const tenantId = ctx.session.user.tenantId;
  if (ctx.session.user.role !== "OWNER") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Owner access required" });
  }

  const tenant = await ctx.db.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, status: true, slug: true },
  });
  if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });

  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
      tenantId,
      tenantSlug: tenant.slug,
      tenantDb: createTenantPrisma(tenantId),
    },
  });
});

// ──────────────────────────────────────────────────────────────
// Exports
// ──────────────────────────────────────────────────────────────

export const router = t.router;
export const adminProcedure = t.procedure.use(enforceAdmin);
export const ownerProcedure = t.procedure.use(enforceOwner);

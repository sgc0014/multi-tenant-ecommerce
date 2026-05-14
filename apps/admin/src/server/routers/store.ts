import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure, ownerProcedure } from "../trpc";
import {
  updateStoreSchema,
  updateThemeSchema,
  updateSettingsSchema,
  announcementSchema,
} from "@saas/validators";
import { invalidate, cacheKeys } from "@/lib/redis";
import Stripe from "stripe";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

export const storeRouter = router({
  // ── Store info ──────────────────────────────────────────────────
  settings: adminProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      include: {
        store: true,
        settings: true,
        theme: true,
        domains: { where: { status: "VERIFIED" } },
      },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });
    return tenant;
  }),

  updateStore: adminProcedure
    .input(updateStoreSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db.store.upsert({
        where: { tenantId: ctx.tenantId },
        update: input,
        create: { tenantId: ctx.tenantId, name: input.name ?? "", ...input },
      });
      await invalidate(cacheKeys.storeSettings(ctx.tenantId));
      return updated;
    }),

  updateTheme: adminProcedure
    .input(updateThemeSchema)
    .mutation(async ({ ctx, input }) => {
      const updated = await ctx.db.storeTheme.upsert({
        where: { tenantId: ctx.tenantId },
        update: input,
        create: { tenantId: ctx.tenantId, ...input },
      });
      await invalidate(cacheKeys.storeTheme(ctx.tenantId));
      return updated;
    }),

  updateSettings: adminProcedure
    .input(updateSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.storeSetting.upsert({
        where: { tenantId: ctx.tenantId },
        update: input,
        create: { tenantId: ctx.tenantId, ...input },
      });
    }),

  // ── Stripe Connect ──────────────────────────────────────────────
  stripeConnectOnboard: ownerProcedure.mutation(async ({ ctx }) => {
    const tenant = await ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { stripeAccountId: true, name: true },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });

    let stripeAccountId = tenant.stripeAccountId;

    if (!stripeAccountId) {
      const account = await stripe.accounts.create({
        type: "express",
        metadata: { tenantId: ctx.tenantId },
      });
      stripeAccountId = account.id;
      await ctx.db.tenant.update({
        where: { id: ctx.tenantId },
        data: { stripeAccountId },
      });
    }

    const accountLink = await stripe.accountLinks.create({
      account: stripeAccountId,
      refresh_url: `${process.env["NEXT_PUBLIC_ADMIN_URL"]}/admin/settings?stripe=refresh`,
      return_url: `${process.env["NEXT_PUBLIC_ADMIN_URL"]}/admin/settings?stripe=success`,
      type: "account_onboarding",
    });

    return { url: accountLink.url };
  }),

  stripeStatus: adminProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: { stripeAccountId: true, stripeOnboardingDone: true, stripeChargesEnabled: true, stripePayoutsEnabled: true },
    });
    return {
      stripeAccountId: tenant?.stripeAccountId,
      stripeOnboarded: tenant?.stripeOnboardingDone ?? false,
      chargesEnabled: tenant?.stripeChargesEnabled ?? false,
      payoutsEnabled: tenant?.stripePayoutsEnabled ?? false,
    };
  }),

  // ── Announcements ───────────────────────────────────────────────
  announcements: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.announcement.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: { createdAt: "desc" },
    });
  }),

  createAnnouncement: adminProcedure
    .input(announcementSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.announcement.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  deleteAnnouncement: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.announcement.deleteMany({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      return { success: true };
    }),

  // ── Shipping zones ──────────────────────────────────────────────
  shippingZones: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.shippingZone.findMany({
      where: { tenantId: ctx.tenantId },
      include: { rates: { orderBy: { minWeight: "asc" } } },
      orderBy: { name: "asc" },
    });
  }),

  createShippingZone: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        countries: z.array(z.string().length(2)),
        rates: z.array(
          z.object({
            name: z.string().min(1),
            price: z.number().min(0),
            minWeight: z.number().min(0).optional(),
            maxWeight: z.number().min(0).optional(),
            estimatedDays: z.number().int().min(0).optional(),
            isFreeShipping: z.boolean().default(false),
            freeShippingThreshold: z.number().min(0).optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { rates, ...zoneData } = input;
      return ctx.db.shippingZone.create({
        data: {
          ...zoneData,
          tenantId: ctx.tenantId,
          rates: { create: rates },
        },
        include: { rates: true },
      });
    }),

  deleteShippingZone: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.shippingZone.deleteMany({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      return { success: true };
    }),

  // ── Analytics ───────────────────────────────────────────────────
  analytics: adminProcedure
    .input(z.object({ period: z.enum(["7d", "30d", "90d", "1y"]).default("30d") }))
    .query(async ({ ctx, input }) => {
      const days = { "7d": 7, "30d": 30, "90d": 90, "1y": 365 }[input.period];
      const from = new Date();
      from.setDate(from.getDate() - days);

      const [revenue, orders, customers, topProducts] = await Promise.all([
        ctx.db.order.aggregate({
          where: {
            tenantId: ctx.tenantId,
            paymentStatus: "PAID",
            createdAt: { gte: from },
          },
          _sum: { total: true },
          _count: { id: true },
        }),
        ctx.db.order.groupBy({
          by: ["status"],
          where: { tenantId: ctx.tenantId, createdAt: { gte: from } },
          _count: { id: true },
        }),
        ctx.db.customer.count({
          where: { tenantId: ctx.tenantId, createdAt: { gte: from } },
        }),
        ctx.db.orderItem.groupBy({
          by: ["productId"],
          where: {
            order: { tenantId: ctx.tenantId, paymentStatus: "PAID", createdAt: { gte: from } },
          },
          _sum: { quantity: true, totalPrice: true },
          orderBy: { _sum: { totalPrice: "desc" } },
          take: 5,
        }),
      ]);

      // Fetch product names for top products
      const productIds = topProducts.map((p) => p.productId);
      const productNames = await ctx.db.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true },
      });
      const nameMap = Object.fromEntries(productNames.map((p) => [p.id, p.name]));

      return {
        revenue: Number(revenue._sum.total ?? 0),
        orderCount: revenue._count.id,
        newCustomers: customers,
        ordersByStatus: orders,
        topProducts: topProducts.map((p) => ({
          productId: p.productId,
          name: nameMap[p.productId] ?? "Unknown",
          revenue: Number(p._sum.totalPrice ?? 0),
          unitsSold: Number(p._sum.quantity ?? 0),
        })),
      };
    }),

  // ── Domains ─────────────────────────────────────────────────────
  domains: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.domain.findMany({
      where: { tenantId: ctx.tenantId },
      orderBy: { createdAt: "desc" },
    });
  }),

  addDomain: ownerProcedure
    .input(z.object({ domain: z.string().min(3).max(253) }))
    .mutation(async ({ ctx, input }) => {
      // Normalize domain
      const domain = input.domain.toLowerCase().replace(/^https?:\/\//, "").replace(/\/$/, "");

      const existing = await ctx.db.domain.findUnique({ where: { domain } });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Domain already registered" });

      // Generate a TXT record for verification
      const txtRecord = `saas-verify=${crypto.randomUUID()}`;

      return ctx.db.domain.create({
        data: {
          tenantId: ctx.tenantId,
          domain,
          txtRecord,
          status: "PENDING",
        },
      });
    }),

  verifyDomain: ownerProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const domainRecord = await ctx.db.domain.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!domainRecord) throw new TRPCError({ code: "NOT_FOUND" });

      // In production this would do a real DNS TXT lookup.
      // For now, simulate by checking if txtRecord is set.
      if (!domainRecord.txtRecord) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No verification record found" });
      }

      // Attempt DNS resolution via public DNS API
      let verified = false;
      try {
        const res = await fetch(
          `https://dns.google/resolve?name=${domainRecord.domain}&type=TXT`
        );
        const data = await res.json() as { Answer?: { data: string }[] };
        const txtAnswers = data.Answer?.map((a) => a.data.replace(/"/g, "")) ?? [];
        verified = txtAnswers.some((t) => t === domainRecord.txtRecord);
      } catch {
        // DNS lookup failed — treat as not verified
      }

      if (!verified) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "DNS TXT record not found. Make sure you've added the verification record and allow up to 48 hours for propagation.",
        });
      }

      return ctx.db.domain.update({
        where: { id: input.id },
        data: { status: "VERIFIED", verifiedAt: new Date() },
      });
    }),

  setPrimaryDomain: ownerProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const domainRecord = await ctx.db.domain.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId, status: "VERIFIED" },
      });
      if (!domainRecord) throw new TRPCError({ code: "NOT_FOUND", message: "Verified domain not found" });

      // Clear existing primary, set new one
      await ctx.db.domain.updateMany({
        where: { tenantId: ctx.tenantId, isPrimary: true },
        data: { isPrimary: false },
      });
      return ctx.db.domain.update({
        where: { id: input.id },
        data: { isPrimary: true },
      });
    }),

  deleteDomain: ownerProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.domain.deleteMany({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      return { success: true };
    }),
});

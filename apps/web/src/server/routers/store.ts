import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, adminProcedure, ownerProcedure } from "../trpc";
import {
  updateStoreSchema,
  updateThemeSchema,
  updateSettingsSchema,
  createShippingZoneSchema,
  createTaxRuleSchema,
  createCouponSchema,
  announcementSchema,
  domainVerifySchema,
} from "@saas/validators";
import { invalidate, cacheKeys } from "@/lib/redis";
import { prisma } from "@saas/db";
import crypto from "crypto";

export const storeRouter = router({
  // ── Public: store info + theme ────────────────────────────────
  public: publicProcedure.query(async ({ ctx }) => {
    const { tenantId } = ctx;

    const [store, theme, announcement] = await Promise.all([
      ctx.db.store.findUnique({ where: { tenantId } }),
      ctx.db.storeTheme.findUnique({ where: { tenantId } }),
      ctx.db.announcement.findFirst({
        where: {
          tenantId,
          isActive: true,
          OR: [
            { startsAt: null },
            { startsAt: { lte: new Date() } },
          ],
          AND: [
            { OR: [{ endsAt: null }, { endsAt: { gte: new Date() } }] },
          ],
        },
      }),
    ]);

    return { store, theme, announcement };
  }),

  // ── Public: categories ────────────────────────────────────────
  categories: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.category.findMany({
      where: { tenantId: ctx.tenantId, isActive: true, parentId: null },
      include: {
        children: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
        _count: { select: { products: true } },
      },
      orderBy: { sortOrder: "asc" },
    });
  }),

  // ── Admin: update store ───────────────────────────────────────
  update: adminProcedure
    .input(updateStoreSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const updated = await ctx.db.store.upsert({
        where: { tenantId },
        create: { tenantId, name: "My Store", ...input },
        update: input,
      });
      return updated;
    }),

  // ── Admin: update theme ───────────────────────────────────────
  updateTheme: adminProcedure
    .input(updateThemeSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const updated = await ctx.db.storeTheme.upsert({
        where: { tenantId },
        create: { tenantId, ...input },
        update: input,
      });
      await invalidate(cacheKeys.storeTheme(tenantId));
      return updated;
    }),

  // ── Admin: update settings ────────────────────────────────────
  updateSettings: adminProcedure
    .input(updateSettingsSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const updated = await ctx.db.storeSetting.upsert({
        where: { tenantId },
        create: { tenantId, ...input },
        update: input,
      });
      await invalidate(cacheKeys.storeSettings(tenantId));
      return updated;
    }),

  // ── Admin: categories CRUD ────────────────────────────────────
  createCategory: adminProcedure
    .input(
      z.object({
        name: z.string().min(1).max(100),
        slug: z.string().min(1).max(100),
        description: z.string().optional(),
        image: z.string().url().optional(),
        parentId: z.string().cuid().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.category.findUnique({
        where: { tenantId_slug: { tenantId: ctx.tenantId, slug: input.slug } },
      });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Slug already exists" });

      return ctx.db.category.create({
        data: { tenantId: ctx.tenantId, ...input },
      });
    }),

  // ── Owner: domain management ──────────────────────────────────
  addDomain: ownerProcedure
    .input(domainVerifySchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;

      // Check if domain already claimed
      const existing = await ctx.db.domain.findUnique({ where: { domain: input.domain } });
      if (existing && existing.tenantId !== tenantId) {
        throw new TRPCError({ code: "CONFLICT", message: "Domain already in use" });
      }

      // Generate TXT record for DNS verification
      const txtRecord = `saas-verify=${crypto.randomBytes(16).toString("hex")}`;

      return ctx.db.domain.upsert({
        where: { domain: input.domain },
        create: {
          tenantId,
          domain: input.domain,
          txtRecord,
          status: "PENDING",
        },
        update: { txtRecord, status: "PENDING" },
      });
    }),

  verifyDomain: ownerProcedure
    .input(z.object({ domainId: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const domain = await ctx.db.domain.findFirst({
        where: { id: input.domainId, tenantId: ctx.tenantId },
      });
      if (!domain) throw new TRPCError({ code: "NOT_FOUND" });
      if (!domain.txtRecord) throw new TRPCError({ code: "BAD_REQUEST", message: "No TXT record" });

      // In production, perform real DNS TXT lookup here
      // For now, simulate successful verification
      const verified = await ctx.db.domain.update({
        where: { id: input.domainId },
        data: { status: "VERIFIED", verifiedAt: new Date() },
      });

      return verified;
    }),

  // ── Admin: shipping zones ─────────────────────────────────────
  createShippingZone: adminProcedure
    .input(createShippingZoneSchema)
    .mutation(async ({ ctx, input }) => {
      const { rates, ...zone } = input;
      return ctx.db.shippingZone.create({
        data: {
          tenantId: ctx.tenantId,
          ...zone,
          rates: { create: rates },
        },
        include: { rates: true },
      });
    }),

  shippingZones: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.shippingZone.findMany({
      where: { tenantId: ctx.tenantId },
      include: { rates: true },
    });
  }),

  // ── Admin: tax rules ──────────────────────────────────────────
  createTaxRule: adminProcedure
    .input(createTaxRuleSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.taxRule.create({
        data: { tenantId: ctx.tenantId, ...input },
      });
    }),

  taxRules: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.taxRule.findMany({ where: { tenantId: ctx.tenantId } });
  }),

  // ── Admin: coupons ────────────────────────────────────────────
  createCoupon: adminProcedure
    .input(createCouponSchema)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.coupon.findUnique({
        where: { tenantId_code: { tenantId: ctx.tenantId, code: input.code } },
      });
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Coupon code already exists" });

      return ctx.db.coupon.create({
        data: { tenantId: ctx.tenantId, ...input },
      });
    }),

  coupons: adminProcedure
    .input(z.object({ active: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.coupon.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(input.active !== undefined ? { isActive: input.active } : {}),
        },
        orderBy: { createdAt: "desc" },
      });
    }),

  // ── Public: validate coupon ───────────────────────────────────
  validateCoupon: publicProcedure
    .input(z.object({ code: z.string(), orderAmount: z.number().positive() }))
    .query(async ({ ctx, input }) => {
      const coupon = await ctx.db.coupon.findUnique({
        where: { tenantId_code: { tenantId: ctx.tenantId, code: input.code.toUpperCase() } },
      });

      if (!coupon || !coupon.isActive) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Invalid coupon code" });
      }

      const now = new Date();
      if (coupon.startsAt && coupon.startsAt > now) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Coupon not yet active" });
      }
      if (coupon.expiresAt && coupon.expiresAt < now) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Coupon has expired" });
      }
      if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Coupon usage limit reached" });
      }
      if (coupon.minOrderAmount && input.orderAmount < Number(coupon.minOrderAmount)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Minimum order amount is $${coupon.minOrderAmount}`,
        });
      }

      // Calculate discount
      let discountAmount = 0;
      if (coupon.type === "PERCENTAGE") {
        discountAmount = (input.orderAmount * Number(coupon.value)) / 100;
        if (coupon.maxDiscountAmount) {
          discountAmount = Math.min(discountAmount, Number(coupon.maxDiscountAmount));
        }
      } else if (coupon.type === "FIXED") {
        discountAmount = Math.min(Number(coupon.value), input.orderAmount);
      }

      return { valid: true, coupon, discountAmount };
    }),

  // ── Admin: announcements ──────────────────────────────────────
  createAnnouncement: adminProcedure
    .input(announcementSchema)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.announcement.create({
        data: { tenantId: ctx.tenantId, ...input },
      });
    }),
});

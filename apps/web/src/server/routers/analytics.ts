import { z } from "zod";
import { router, adminProcedure, publicProcedure } from "../trpc";
import { analyticsEventSchema, analyticsQuerySchema } from "@saas/validators";
import { getOrSet, cacheKeys } from "@/lib/redis";
import { CACHE_TTL } from "@saas/config";

export const analyticsRouter = router({
  // ── Public: track event ───────────────────────────────────────
  track: publicProcedure
    .input(analyticsEventSchema)
    .mutation(async ({ ctx, input }) => {
      await ctx.db.analyticsEvent.create({
        data: {
          tenantId: ctx.tenantId,
          ...input,
        },
      });
      return { ok: true };
    }),

  // ── Admin: dashboard KPIs ─────────────────────────────────────
  dashboard: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(365).default(30) }))
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { days } = input;
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const prevSince = new Date(Date.now() - days * 2 * 24 * 60 * 60 * 1000);

      const cacheKey = cacheKeys.analytics(tenantId, `dashboard-${days}`);
      return getOrSet(
        cacheKey,
        async () => {
          const [
            totalRevenue,
            prevRevenue,
            totalOrders,
            prevOrders,
            totalCustomers,
            newCustomers,
            recentOrders,
            topProducts,
          ] = await Promise.all([
            // Revenue this period
            ctx.db.order.aggregate({
              where: { tenantId, paymentStatus: "PAID", createdAt: { gte: since } },
              _sum: { total: true },
              _count: true,
            }),
            // Revenue previous period
            ctx.db.order.aggregate({
              where: {
                tenantId,
                paymentStatus: "PAID",
                createdAt: { gte: prevSince, lt: since },
              },
              _sum: { total: true },
            }),
            // Orders this period
            ctx.db.order.count({ where: { tenantId, createdAt: { gte: since } } }),
            // Orders previous period
            ctx.db.order.count({
              where: { tenantId, createdAt: { gte: prevSince, lt: since } },
            }),
            // Total customers
            ctx.db.customer.count({ where: { tenantId } }),
            // New customers this period
            ctx.db.customer.count({ where: { tenantId, createdAt: { gte: since } } }),
            // Recent orders
            ctx.db.order.findMany({
              where: { tenantId },
              orderBy: { createdAt: "desc" },
              take: 5,
              select: {
                id: true,
                orderNumber: true,
                total: true,
                status: true,
                createdAt: true,
                customer: { select: { email: true, firstName: true, lastName: true } },
                guestEmail: true,
              },
            }),
            // Top products
            ctx.db.orderItem.groupBy({
              by: ["productId"],
              where: {
                order: { tenantId, paymentStatus: "PAID", createdAt: { gte: since } },
              },
              _sum: { quantity: true, totalPrice: true },
              orderBy: { _sum: { totalPrice: "desc" } },
              take: 5,
            }),
          ]);

          const revenue = Number(totalRevenue._sum.total ?? 0);
          const prevRev = Number(prevRevenue._sum.total ?? 0);
          const revenueChange = prevRev > 0 ? ((revenue - prevRev) / prevRev) * 100 : 0;
          const ordersChange = prevOrders > 0 ? ((totalOrders - prevOrders) / prevOrders) * 100 : 0;

          return {
            revenue,
            revenueChange,
            orders: totalOrders,
            ordersChange,
            customers: totalCustomers,
            newCustomers,
            recentOrders,
            topProducts,
          };
        },
        CACHE_TTL.ANALYTICS
      );
    }),

  // ── Admin: revenue over time ──────────────────────────────────
  revenueOverTime: adminProcedure
    .input(analyticsQuerySchema)
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { from, to } = input;

      const orders = await ctx.db.order.findMany({
        where: {
          tenantId,
          paymentStatus: "PAID",
          createdAt: { gte: new Date(from), lte: new Date(to) },
        },
        select: { total: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      });

      // Group by day
      const byDay = new Map<string, number>();
      for (const order of orders) {
        const day = order.createdAt.toISOString().split("T")[0] ?? "";
        byDay.set(day, (byDay.get(day) ?? 0) + Number(order.total));
      }

      return Array.from(byDay.entries()).map(([date, revenue]) => ({ date, revenue }));
    }),

  // ── Admin: conversion funnel ──────────────────────────────────
  conversionFunnel: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(90).default(30) }))
    .query(async ({ ctx, input }) => {
      const since = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
      const tenantId = ctx.tenantId;

      const [sessions, cartAdds, checkouts, purchases] = await Promise.all([
        ctx.db.analyticsEvent.count({
          where: { tenantId, eventType: "page_view", createdAt: { gte: since } },
        }),
        ctx.db.analyticsEvent.count({
          where: { tenantId, eventType: "add_to_cart", createdAt: { gte: since } },
        }),
        ctx.db.analyticsEvent.count({
          where: { tenantId, eventType: "checkout_start", createdAt: { gte: since } },
        }),
        ctx.db.order.count({
          where: { tenantId, paymentStatus: "PAID", createdAt: { gte: since } },
        }),
      ]);

      return [
        { stage: "Sessions", count: sessions },
        { stage: "Add to Cart", count: cartAdds },
        { stage: "Checkout", count: checkouts },
        { stage: "Purchase", count: purchases },
      ];
    }),
});

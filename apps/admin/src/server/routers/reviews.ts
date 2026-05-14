import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../trpc";

export const reviewsRouter = router({
  list: adminProcedure
    .input(
      z.object({
        cursor: z.string().cuid().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
        rating: z.number().int().min(1).max(5).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { cursor, limit, status, rating } = input;

      const items = await ctx.db.review.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(status ? { status } : {}),
          ...(rating ? { rating } : {}),
        },
        include: {
          product: { select: { id: true, name: true, slug: true } },
          customer: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
      });

      let nextCursor: string | undefined;
      if (items.length > limit) {
        const next = items.pop();
        nextCursor = next?.id;
      }
      return { items, nextCursor };
    }),

  updateStatus: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        status: z.enum(["APPROVED", "REJECTED"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.db.review.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!review) throw new TRPCError({ code: "NOT_FOUND" });

      const updated = await ctx.db.review.update({
        where: { id: input.id },
        data: { status: input.status },
      });

      // Recalculate product rating
      const stats = await ctx.db.review.aggregate({
        where: { productId: review.productId, tenantId: ctx.tenantId, status: "APPROVED" },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await ctx.db.product.update({
        where: { id: review.productId },
        data: {
          averageRating: stats._avg.rating ?? 0,
          reviewCount: stats._count.rating,
        },
      });

      return updated;
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.db.review.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!review) throw new TRPCError({ code: "NOT_FOUND" });

      await ctx.db.review.delete({ where: { id: input.id } });

      // Recalculate product rating
      const stats = await ctx.db.review.aggregate({
        where: { productId: review.productId, tenantId: ctx.tenantId, status: "APPROVED" },
        _avg: { rating: true },
        _count: { rating: true },
      });

      await ctx.db.product.update({
        where: { id: review.productId },
        data: {
          averageRating: stats._avg.rating ?? 0,
          reviewCount: stats._count.rating,
        },
      });

      return { success: true };
    }),

  stats: adminProcedure.query(async ({ ctx }) => {
    const [pending, approved, rejected, byRating] = await Promise.all([
      ctx.db.review.count({ where: { tenantId: ctx.tenantId, status: "PENDING" } }),
      ctx.db.review.count({ where: { tenantId: ctx.tenantId, status: "APPROVED" } }),
      ctx.db.review.count({ where: { tenantId: ctx.tenantId, status: "REJECTED" } }),
      ctx.db.review.groupBy({
        by: ["rating"],
        where: { tenantId: ctx.tenantId, status: "APPROVED" },
        _count: { rating: true },
        orderBy: { rating: "asc" },
      }),
    ]);

    return { pending, approved, rejected, byRating };
  }),
});

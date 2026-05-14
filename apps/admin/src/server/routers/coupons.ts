import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../trpc";
import { createCouponSchema } from "@saas/validators";

export const couponsRouter = router({
  list: adminProcedure
    .input(
      z.object({
        cursor: z.string().cuid().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { cursor, limit, isActive } = input;

      const items = await ctx.db.coupon.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(isActive !== undefined ? { isActive } : {}),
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

  create: adminProcedure
    .input(createCouponSchema)
    .mutation(async ({ ctx, input }) => {
      const exists = await ctx.db.coupon.findFirst({
        where: { tenantId: ctx.tenantId, code: input.code },
      });
      if (exists) {
        throw new TRPCError({ code: "CONFLICT", message: "Coupon code already exists" });
      }

      return ctx.db.coupon.create({
        data: { ...input, tenantId: ctx.tenantId },
      });
    }),

  update: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: createCouponSchema.partial() }))
    .mutation(async ({ ctx, input }) => {
      const coupon = await ctx.db.coupon.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!coupon) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.coupon.update({
        where: { id: input.id },
        data: input.data,
      });
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const coupon = await ctx.db.coupon.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!coupon) throw new TRPCError({ code: "NOT_FOUND" });

      await ctx.db.coupon.delete({ where: { id: input.id } });
      return { success: true };
    }),

  toggle: adminProcedure
    .input(z.object({ id: z.string().cuid(), isActive: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const coupon = await ctx.db.coupon.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!coupon) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.coupon.update({
        where: { id: input.id },
        data: { isActive: input.isActive },
      });
    }),
});

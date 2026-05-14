import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../trpc";

export const customersRouter = router({
  list: adminProcedure
    .input(
      z.object({
        cursor: z.string().cuid().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        search: z.string().max(200).optional(),
        from: z.string().optional(),
        to: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { cursor, limit, search, from, to } = input;

      const items = await ctx.db.customer.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(search
            ? {
                OR: [
                  { email: { contains: search, mode: "insensitive" } },
                  { firstName: { contains: search, mode: "insensitive" } },
                  { lastName: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
          ...(from || to
            ? {
                createdAt: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
        },
        include: {
          _count: { select: { orders: true } },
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

  byId: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const customer = await ctx.db.customer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          addresses: true,
          orders: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
              id: true,
              orderNumber: true,
              status: true,
              total: true,
              createdAt: true,
            },
          },
          wishlistItems: {
            include: { product: { select: { id: true, name: true, slug: true } } },
            take: 10,
          },
          _count: { select: { orders: true } },
        },
      });
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });
      return customer;
    }),

  stats: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const [totalOrders, totalSpent] = await Promise.all([
        ctx.db.order.count({
          where: { customerId: input.id, tenantId: ctx.tenantId, paymentStatus: "PAID" },
        }),
        ctx.db.order.aggregate({
          where: { customerId: input.id, tenantId: ctx.tenantId, paymentStatus: "PAID" },
          _sum: { total: true },
        }),
      ]);

      return {
        totalOrders,
        totalSpent: Number(totalSpent._sum.total ?? 0),
      };
    }),

  suspend: adminProcedure
    .input(z.object({ id: z.string().cuid(), suspended: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const customer = await ctx.db.customer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.customer.update({
        where: { id: input.id },
        data: { isActive: !input.suspended },
      });
    }),
});

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure, publicProcedure } from "../trpc";
import {
  customerRegisterSchema,
  customerUpdateSchema,
  customerAddressSchema,
  listCustomersSchema,
} from "@saas/validators";
import bcrypt from "bcryptjs";

export const customersRouter = router({
  // ── Public: register customer ─────────────────────────────────
  register: publicProcedure
    .input(customerRegisterSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;

      const existing = await ctx.db.customer.findUnique({
        where: { tenantId_email: { tenantId, email: input.email } },
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Email already registered" });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);
      const customer = await ctx.db.customer.create({
        data: {
          tenantId,
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone,
          passwordHash,
          marketingConsent: input.marketingConsent,
        },
      });

      return { id: customer.id, email: customer.email };
    }),

  // ── Admin: list customers ─────────────────────────────────────
  adminList: adminProcedure
    .input(listCustomersSchema)
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { cursor, limit, search, tags } = input;

      const items = await ctx.db.customer.findMany({
        where: {
          tenantId,
          ...(search
            ? {
                OR: [
                  { email: { contains: search, mode: "insensitive" } },
                  { firstName: { contains: search, mode: "insensitive" } },
                  { lastName: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
          ...(tags?.length ? { tags: { hasSome: tags } } : {}),
        },
        orderBy: { createdAt: "desc" },
        take: limit + 1,
        cursor: cursor ? { id: cursor } : undefined,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          totalSpent: true,
          orderCount: true,
          createdAt: true,
          tags: true,
          lastOrderAt: true,
        },
      });

      let nextCursor: string | undefined;
      if (items.length > limit) {
        const next = items.pop();
        nextCursor = next?.id;
      }
      return { items, nextCursor };
    }),

  // ── Admin: customer detail ────────────────────────────────────
  adminById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const customer = await ctx.db.customer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          addresses: true,
          orders: {
            orderBy: { createdAt: "desc" },
            take: 5,
            select: { id: true, orderNumber: true, total: true, status: true, createdAt: true },
          },
          _count: { select: { orders: true, reviews: true } },
        },
      });
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });
      return customer;
    }),

  // ── Admin: update customer ────────────────────────────────────
  update: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: customerUpdateSchema }))
    .mutation(async ({ ctx, input }) => {
      const customer = await ctx.db.customer.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });

      return ctx.db.customer.update({
        where: { id: input.id },
        data: input.data,
      });
    }),

  // ── Admin: add customer address ───────────────────────────────
  addAddress: adminProcedure
    .input(z.object({ customerId: z.string().cuid(), address: customerAddressSchema }))
    .mutation(async ({ ctx, input }) => {
      const customer = await ctx.db.customer.findFirst({
        where: { id: input.customerId, tenantId: ctx.tenantId },
      });
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });

      if (input.address.isDefault) {
        await ctx.db.customerAddress.updateMany({
          where: { customerId: input.customerId },
          data: { isDefault: false },
        });
      }

      return ctx.db.customerAddress.create({
        data: { customerId: input.customerId, ...input.address },
      });
    }),

  // ── Admin: analytics summary ──────────────────────────────────
  stats: adminProcedure.query(async ({ ctx }) => {
    const { tenantId } = ctx;
    const [total, newThisMonth, topSpenders] = await Promise.all([
      ctx.db.customer.count({ where: { tenantId } }),
      ctx.db.customer.count({
        where: {
          tenantId,
          createdAt: { gte: new Date(new Date().setDate(1)) },
        },
      }),
      ctx.db.customer.findMany({
        where: { tenantId },
        orderBy: { totalSpent: "desc" },
        take: 5,
        select: { id: true, email: true, firstName: true, lastName: true, totalSpent: true, orderCount: true },
      }),
    ]);

    return { total, newThisMonth, topSpenders };
  }),
});

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../trpc";
import { createProductSchema, updateProductSchema, bulkProductActionSchema } from "@saas/validators";
import { invalidate, cacheKeys } from "@/lib/redis";

export const productsRouter = router({
  list: adminProcedure
    .input(
      z.object({
        cursor: z.string().cuid().optional(),
        limit: z.number().int().min(1).max(100).default(20),
        status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
        search: z.string().max(200).optional(),
        categoryId: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { cursor, limit, status, search, categoryId } = input;
      const items = await ctx.tenantDb.product.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(status ? { status } : {}),
          ...(categoryId ? { categoryId } : {}),
          ...(search
            ? {
                OR: [
                  { name: { contains: search, mode: "insensitive" } },
                  { sku: { contains: search, mode: "insensitive" } },
                ],
              }
            : {}),
        },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          variants: true,
          category: { select: { id: true, name: true } },
          _count: { select: { orderItems: true } },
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
      const product = await ctx.tenantDb.product.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          variants: { orderBy: { sortOrder: "asc" } },
          attributes: { orderBy: { sortOrder: "asc" } },
          tags: true,
          category: { select: { id: true, name: true, slug: true } },
        },
      });
      if (!product) throw new TRPCError({ code: "NOT_FOUND" });
      return product;
    }),

  categories: adminProcedure.query(async ({ ctx }) => {
    return ctx.tenantDb.category.findMany({
      where: { tenantId: ctx.tenantId, isActive: true },
      orderBy: { name: "asc" },
    });
  }),

  create: adminProcedure
    .input(createProductSchema)
    .mutation(async ({ ctx, input }) => {
      const { images, variants, attributes, tags, ...data } = input;

      const product = await ctx.db.product.create({
        data: {
          ...data,
          tenantId: ctx.tenantId,
          images: {
            create: images.map((img, idx) => ({ ...img, sortOrder: img.sortOrder ?? idx })),
          },
          variants: { create: variants },
          attributes: { create: attributes },
          tags: { create: tags.map((tag) => ({ tag })) },
        },
        include: { images: true, variants: true },
      });

      await invalidate(
        cacheKeys.productList(ctx.tenantId, ""),
        cacheKeys.product(ctx.tenantId, product.slug)
      );

      return product;
    }),

  update: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: updateProductSchema }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.product.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      const { images, variants, attributes, tags, ...data } = input.data;

      const updated = await ctx.db.product.update({
        where: { id: input.id },
        data: {
          ...data,
          ...(images !== undefined && {
            images: {
              deleteMany: {},
              create: images.map((img, idx) => ({ ...img, sortOrder: img.sortOrder ?? idx })),
            },
          }),
          ...(variants !== undefined && { variants: { deleteMany: {}, create: variants } }),
          ...(attributes !== undefined && { attributes: { deleteMany: {}, create: attributes } }),
          ...(tags !== undefined && {
            tags: { deleteMany: {}, create: tags.map((tag) => ({ tag })) },
          }),
        },
        include: { images: true, variants: true },
      });

      await invalidate(
        cacheKeys.product(ctx.tenantId, updated.slug),
        cacheKeys.productList(ctx.tenantId, "")
      );

      return updated;
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.product.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      await ctx.db.product.delete({ where: { id: input.id } });
      await invalidate(
        cacheKeys.product(ctx.tenantId, existing.slug),
        cacheKeys.productList(ctx.tenantId, "")
      );
      return { success: true };
    }),

  bulkAction: adminProcedure
    .input(bulkProductActionSchema)
    .mutation(async ({ ctx, input }) => {
      const { productIds, action } = input;

      if (action === "DELETE") {
        await ctx.db.product.deleteMany({
          where: { id: { in: productIds }, tenantId: ctx.tenantId },
        });
      } else {
        const statusMap = {
          ACTIVATE: "ACTIVE",
          DEACTIVATE: "DRAFT",
          ARCHIVE: "ARCHIVED",
        } as const;
        await ctx.db.product.updateMany({
          where: { id: { in: productIds }, tenantId: ctx.tenantId },
          data: { status: statusMap[action] },
        });
      }

      await invalidate(cacheKeys.productList(ctx.tenantId, ""));
      return { success: true, count: productIds.length };
    }),

  lowStock: adminProcedure
    .input(z.object({ threshold: z.number().int().min(0).default(5) }))
    .query(async ({ ctx, input }) => {
      return ctx.tenantDb.product.findMany({
        where: {
          tenantId: ctx.tenantId,
          status: "ACTIVE",
          trackInventory: true,
          inventoryQty: { lte: input.threshold },
        },
        include: { images: { where: { isPrimary: true }, take: 1 } },
        orderBy: { inventoryQty: "asc" },
        take: 20,
      });
    }),
});

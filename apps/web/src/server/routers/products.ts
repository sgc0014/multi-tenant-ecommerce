import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, adminProcedure } from "../trpc";
import {
  createProductSchema,
  updateProductSchema,
  bulkProductActionSchema,
  cursorPaginationSchema,
} from "@saas/validators";
import { invalidate, cacheKeys, getOrSet } from "@/lib/redis";
import { CACHE_TTL } from "@saas/config";

export const productsRouter = router({
  // ── Public: storefront product list ──────────────────────────
  list: publicProcedure
    .input(
      cursorPaginationSchema.extend({
        categoryId: z.string().cuid().optional(),
        search: z.string().max(200).optional(),
        minPrice: z.number().min(0).optional(),
        maxPrice: z.number().min(0).optional(),
        inStock: z.boolean().optional(),
        featured: z.boolean().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { cursor, limit, categoryId, search, minPrice, maxPrice, inStock, featured, sortBy, sortOrder } = input;

      // Cache key encodes all filter params
      const cacheKey = cacheKeys.productList(tenantId, JSON.stringify(input));

      return getOrSet(
        cacheKey,
        async () => {
          const items = await ctx.db.product.findMany({
            where: {
              tenantId,
              status: "ACTIVE",
              ...(categoryId ? { categoryId } : {}),
              ...(featured !== undefined ? { isFeatured: featured } : {}),
              ...(inStock ? { inventoryQty: { gt: 0 } } : {}),
              ...(search
                ? {
                    OR: [
                      { name: { contains: search, mode: "insensitive" } },
                      { description: { contains: search, mode: "insensitive" } },
                    ],
                  }
                : {}),
              ...(minPrice !== undefined || maxPrice !== undefined
                ? {
                    price: {
                      ...(minPrice !== undefined ? { gte: minPrice } : {}),
                      ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
                    },
                  }
                : {}),
            },
            include: {
              images: { where: { isPrimary: true }, take: 1 },
              variants: { take: 1, orderBy: { sortOrder: "asc" } },
              category: { select: { id: true, name: true, slug: true } },
              _count: { select: { reviews: true } },
            },
            orderBy: sortBy === "price" ? { price: sortOrder } : { createdAt: sortOrder },
            take: limit + 1,
            cursor: cursor ? { id: cursor } : undefined,
          });

          let nextCursor: string | undefined;
          if (items.length > limit) {
            const next = items.pop();
            nextCursor = next?.id;
          }

          return { items, nextCursor };
        },
        CACHE_TTL.CATALOG
      );
    }),

  // ── Public: single product by slug ───────────────────────────
  bySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const cacheKey = cacheKeys.product(tenantId, input.slug);

      return getOrSet(
        cacheKey,
        async () => {
          const product = await ctx.db.product.findFirst({
            where: { tenantId, slug: input.slug, status: "ACTIVE" },
            include: {
              images: { orderBy: { sortOrder: "asc" } },
              variants: { orderBy: { sortOrder: "asc" } },
              attributes: { orderBy: { sortOrder: "asc" } },
              category: { select: { id: true, name: true, slug: true } },
              tags: true,
              reviews: {
                where: { status: "APPROVED" },
                include: { customer: { select: { firstName: true, lastName: true } } },
                orderBy: { createdAt: "desc" },
                take: 10,
              },
              _count: { select: { reviews: true } },
            },
          });

          if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Product not found" });
          return product;
        },
        CACHE_TTL.PRODUCT
      );
    }),

  // ── Public: featured products ─────────────────────────────────
  featured: publicProcedure
    .input(z.object({ limit: z.number().int().min(1).max(20).default(8) }))
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      return ctx.db.product.findMany({
        where: { tenantId, status: "ACTIVE", isFeatured: true },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          variants: { take: 1 },
        },
        orderBy: { createdAt: "desc" },
        take: input.limit,
      });
    }),

  // ── Admin: list all products ──────────────────────────────────
  adminList: adminProcedure
    .input(
      cursorPaginationSchema.extend({
        status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
        search: z.string().max(200).optional(),
        categoryId: z.string().cuid().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { cursor, limit, status, search, categoryId, sortOrder } = input;

      const items = await ctx.tenantDb.product.findMany({
        where: {
          tenantId,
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
        orderBy: { createdAt: sortOrder },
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

  // ── Admin: get single product ─────────────────────────────────
  adminById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const product = await ctx.tenantDb.product.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          images: { orderBy: { sortOrder: "asc" } },
          variants: { orderBy: { sortOrder: "asc" } },
          attributes: { orderBy: { sortOrder: "asc" } },
          tags: true,
          category: true,
        },
      });
      if (!product) throw new TRPCError({ code: "NOT_FOUND" });
      return product;
    }),

  // ── Admin: create product ─────────────────────────────────────
  create: adminProcedure
    .input(createProductSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { images, variants, attributes, tags, ...data } = input;

      const product = await ctx.db.product.create({
        data: {
          ...data,
          tenantId,
          price: data.price,
          images: {
            create: images.map((img, idx) => ({
              ...img,
              sortOrder: img.sortOrder ?? idx,
            })),
          },
          variants: { create: variants },
          attributes: { create: attributes },
          tags: { create: tags.map((tag) => ({ tag })) },
        },
        include: { images: true, variants: true },
      });

      // Invalidate catalog cache
      await invalidate(
        cacheKeys.productList(tenantId, ""),
        cacheKeys.product(tenantId, product.slug)
      );

      return product;
    }),

  // ── Admin: update product ─────────────────────────────────────
  update: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: updateProductSchema }))
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;

      // Verify ownership
      const existing = await ctx.db.product.findFirst({
        where: { id: input.id, tenantId },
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
              create: images.map((img, idx) => ({
                ...img,
                sortOrder: img.sortOrder ?? idx,
              })),
            },
          }),
          ...(variants !== undefined && {
            variants: {
              deleteMany: {},
              create: variants,
            },
          }),
          ...(attributes !== undefined && {
            attributes: {
              deleteMany: {},
              create: attributes,
            },
          }),
          ...(tags !== undefined && {
            tags: {
              deleteMany: {},
              create: tags.map((tag) => ({ tag })),
            },
          }),
        },
        include: { images: true, variants: true },
      });

      await invalidate(
        cacheKeys.product(tenantId, updated.slug),
        cacheKeys.productList(tenantId, "")
      );

      return updated;
    }),

  // ── Admin: delete product ─────────────────────────────────────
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

  // ── Admin: bulk action ────────────────────────────────────────
  bulkAction: adminProcedure
    .input(bulkProductActionSchema)
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { productIds, action } = input;

      if (action === "DELETE") {
        await ctx.db.product.deleteMany({
          where: { id: { in: productIds }, tenantId },
        });
      } else {
        const statusMap = {
          ACTIVATE: "ACTIVE",
          DEACTIVATE: "DRAFT",
          ARCHIVE: "ARCHIVED",
        } as const;

        await ctx.db.product.updateMany({
          where: { id: { in: productIds }, tenantId },
          data: { status: statusMap[action] },
        });
      }

      // Invalidate entire catalog cache for tenant
      await invalidate(cacheKeys.productList(tenantId, ""));
      return { success: true, count: productIds.length };
    }),

  // ── Admin: low stock alert ────────────────────────────────────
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

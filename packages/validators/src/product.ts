import { z } from "zod";

export const productStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const productVariantSchema = z.object({
  id: z.string().cuid().optional(),
  sku: z.string().max(100).optional(),
  barcode: z.string().max(100).optional(),
  title: z.string().min(1).max(255),
  options: z.record(z.string()),
  price: z.number().positive().multipleOf(0.01),
  compareAtPrice: z.number().positive().multipleOf(0.01).optional(),
  costPrice: z.number().positive().multipleOf(0.01).optional(),
  weight: z.number().positive().optional(),
  image: z.string().url().optional(),
  trackInventory: z.boolean().default(true),
  inventoryQty: z.number().int().min(0).default(0),
  allowBackorder: z.boolean().default(false),
  isDefault: z.boolean().default(false),
  sortOrder: z.number().int().min(0).default(0),
});

export const productAttributeSchema = z.object({
  name: z.string().min(1).max(100),
  values: z.array(z.string().min(1).max(100)).min(1),
  sortOrder: z.number().int().min(0).default(0),
});

export const createProductSchema = z.object({
  name: z.string().min(1).max(255),
  slug: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().max(10000).optional(),
  shortDescription: z.string().max(500).optional(),
  status: productStatusSchema.default("DRAFT"),
  price: z.number().positive().multipleOf(0.01),
  compareAtPrice: z.number().positive().multipleOf(0.01).optional(),
  costPrice: z.number().positive().multipleOf(0.01).optional(),
  sku: z.string().max(100).optional(),
  barcode: z.string().max(100).optional(),
  weight: z.number().positive().optional(),
  weightUnit: z.string().optional(),
  taxable: z.boolean().default(true),
  taxRate: z.number().min(0).max(100).optional(),
  requiresShipping: z.boolean().default(true),
  trackInventory: z.boolean().default(false),
  inventoryQty: z.number().int().min(0).default(0),
  allowBackorder: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isDigital: z.boolean().default(false),
  categoryId: z.string().cuid().optional(),
  metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(500).optional(),
  metaKeywords: z.string().max(255).optional(),
  tags: z.array(z.string()).default([]),
  images: z
    .array(
      z.object({
        url: z.string().url(),
        altText: z.string().optional(),
        sortOrder: z.number().int().min(0).default(0),
        isPrimary: z.boolean().default(false),
      })
    )
    .default([]),
  variants: z.array(productVariantSchema).default([]),
  attributes: z.array(productAttributeSchema).default([]),
});

export const updateProductSchema = createProductSchema.partial();

export const productImportSchema = z.object({
  name: z.string().min(1),
  price: z.coerce.number().positive(),
  sku: z.string().optional(),
  inventory: z.coerce.number().int().min(0).optional(),
  category: z.string().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
});

export const bulkProductActionSchema = z.object({
  productIds: z.array(z.string().cuid()).min(1),
  action: z.enum(["ACTIVATE", "DEACTIVATE", "ARCHIVE", "DELETE"]),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductVariantInput = z.infer<typeof productVariantSchema>;
export type BulkProductActionInput = z.infer<typeof bulkProductActionSchema>;

import { z } from "zod";

export const analyticsEventSchema = z.object({
  eventType: z.enum([
    "page_view",
    "product_view",
    "add_to_cart",
    "remove_from_cart",
    "checkout_start",
    "checkout_step",
    "purchase",
    "search",
  ]),
  sessionId: z.string().max(100).optional(),
  productId: z.string().cuid().optional(),
  orderId: z.string().cuid().optional(),
  metadata: z.record(z.unknown()).optional(),
  path: z.string().max(500).optional(),
  referrer: z.string().max(500).optional(),
});

export const analyticsQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  granularity: z.enum(["hour", "day", "week", "month"]).default("day"),
  metric: z.enum(["revenue", "orders", "customers", "conversion"]).optional(),
});

export type AnalyticsEventInput = z.infer<typeof analyticsEventSchema>;
export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;

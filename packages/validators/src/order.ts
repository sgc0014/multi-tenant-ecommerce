import { z } from "zod";

export const addressSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  company: z.string().max(100).optional(),
  address1: z.string().min(1).max(255),
  address2: z.string().max(255).optional(),
  city: z.string().min(1).max(100),
  state: z.string().max(100).optional(),
  postalCode: z.string().min(1).max(20),
  country: z.string().length(2), // ISO alpha-2
  phone: z.string().max(20).optional(),
});

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().cuid(),
        variantId: z.string().cuid().optional(),
        quantity: z.number().int().min(1).max(999),
      })
    )
    .min(1),
  shippingAddress: addressSchema,
  shippingRateId: z.string().cuid().optional(),
  couponCode: z.string().max(50).optional(),
  customerNote: z.string().max(1000).optional(),
  guestEmail: z.string().email().optional(),
  // Payment
  stripePaymentIntentId: z.string().optional(),
  idempotencyKey: z.string().uuid(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
    "REFUNDED",
    "PARTIALLY_REFUNDED",
  ]),
  staffNote: z.string().max(1000).optional(),
});

export const fulfillOrderSchema = z.object({
  trackingNumber: z.string().max(200).optional(),
  trackingUrl: z.string().url().max(500).optional(),
  shippingCarrier: z.string().max(100).optional(),
  notifyCustomer: z.boolean().default(true),
});

export const refundOrderSchema = z.object({
  amount: z.number().positive().multipleOf(0.01),
  reason: z.string().max(500).optional(),
  notifyCustomer: z.boolean().default(true),
});

export const listOrdersSchema = z.object({
  status: z
    .enum([
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
      "PARTIALLY_REFUNDED",
    ])
    .optional(),
  paymentStatus: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"]).optional(),
  cursor: z.string().cuid().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type FulfillOrderInput = z.infer<typeof fulfillOrderSchema>;
export type RefundOrderInput = z.infer<typeof refundOrderSchema>;
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
export type AddressInput = z.infer<typeof addressSchema>;

import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure } from "../trpc";
import { addressSchema } from "@saas/validators";
import Stripe from "stripe";
import { v4 as uuidv4 } from "uuid";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

// Cart item type
const cartItemSchema = z.object({
  productId: z.string().cuid(),
  variantId: z.string().cuid().optional(),
  quantity: z.number().int().min(1).max(999),
});

export const checkoutRouter = router({
  // ── Create PaymentIntent ───────────────────────────────────────
  createPaymentIntent: publicProcedure
    .input(
      z.object({
        items: z.array(cartItemSchema).min(1),
        shippingAddress: addressSchema,
        couponCode: z.string().max(50).optional(),
        shippingRateId: z.string().cuid().optional(),
        idempotencyKey: z.string().uuid().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { tenantId } = ctx;

      // Load tenant Stripe account
      const tenant = await ctx.db.tenant.findUnique({
        where: { id: tenantId },
        select: {
          stripeAccountId: true,
          stripeChargesEnabled: true,
          store: { select: { currency: true, name: true } },
          settings: { select: { stripeEnabled: true } },
        },
      });

      if (!tenant?.stripeAccountId || !tenant.stripeChargesEnabled) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This store is not accepting payments yet",
        });
      }

      const currency = tenant.store?.currency?.toLowerCase() ?? "usd";

      // Calculate cart total from DB (never trust client prices)
      let subtotal = 0;
      const lineItems: Array<{
        productId: string;
        variantId?: string;
        name: string;
        sku?: string | null;
        image?: string | null;
        variantTitle?: string | null;
        price: number;
        quantity: number;
        totalPrice: number;
      }> = [];

      for (const item of input.items) {
        const product = await ctx.db.product.findFirst({
          where: { id: item.productId, tenantId, status: "ACTIVE" },
          include: {
            images: { where: { isPrimary: true }, take: 1 },
            variants: item.variantId
              ? { where: { id: item.variantId } }
              : { where: { isDefault: true }, take: 1 },
          },
        });

        if (!product) {
          throw new TRPCError({ code: "NOT_FOUND", message: `Product not found: ${item.productId}` });
        }

        const variant = product.variants[0];
        const price = variant ? Number(variant.price) : Number(product.price);

        // Inventory check
        if (product.trackInventory && !product.allowBackorder) {
          const availableQty = variant ? variant.inventoryQty : product.inventoryQty;
          if (availableQty < item.quantity) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: `Insufficient stock for ${product.name}`,
            });
          }
        }

        const totalPrice = price * item.quantity;
        subtotal += totalPrice;

        lineItems.push({
          productId: product.id,
          variantId: variant?.id,
          name: product.name,
          sku: variant?.sku ?? product.sku,
          image: product.images[0]?.url,
          variantTitle: variant?.title,
          price,
          quantity: item.quantity,
          totalPrice,
        });
      }

      // Apply coupon
      let discountAmount = 0;
      let couponRecord: { id: string; code: string } | null = null;

      if (input.couponCode) {
        const coupon = await ctx.db.coupon.findUnique({
          where: {
            tenantId_code: { tenantId, code: input.couponCode.toUpperCase() },
          },
        });

        if (coupon?.isActive) {
          if (coupon.type === "PERCENTAGE") {
            discountAmount = (subtotal * Number(coupon.value)) / 100;
          } else if (coupon.type === "FIXED") {
            discountAmount = Math.min(Number(coupon.value), subtotal);
          } else if (coupon.type === "FREE_SHIPPING") {
            discountAmount = 0; // handled in shipping calc
          }
          couponRecord = { id: coupon.id, code: coupon.code };
        }
      }

      // Shipping
      let shippingCost = 0;
      if (input.shippingRateId) {
        const rate = await ctx.db.shippingRate.findUnique({
          where: { id: input.shippingRateId },
        });
        if (rate) shippingCost = Number(rate.price);
      }

      // Tax (simplified — use real tax calculation in production)
      const taxRate = 0; // pull from TaxRule
      const taxAmount = (subtotal - discountAmount) * taxRate;
      const total = subtotal - discountAmount + shippingCost + taxAmount;

      if (total < 0.5) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Order total is too low" });
      }

      const idempotencyKey = input.idempotencyKey ?? uuidv4();

      // Create Stripe PaymentIntent on connected account
      const paymentIntent = await stripe.paymentIntents.create(
        {
          amount: Math.round(total * 100),
          currency,
          metadata: {
            tenantId,
            idempotencyKey,
          },
          application_fee_amount: Math.round(total * 100 * 0.025), // 2.5% platform fee
        },
        {
          stripeAccount: tenant.stripeAccountId,
          idempotencyKey: `pi-${idempotencyKey}`,
        }
      );

      // Store pending order data in Redis for webhook pickup
      await ctx.redis.set(
        `pending_order:${paymentIntent.id}`,
        {
          tenantId,
          lineItems,
          subtotal,
          shippingCost,
          taxAmount,
          discountAmount,
          total,
          currency,
          shippingAddress: input.shippingAddress,
          couponCode: couponRecord?.code,
          idempotencyKey,
        },
        { ex: 3600 } // 1 hour TTL
      );

      return {
        clientSecret: paymentIntent.client_secret,
        paymentIntentId: paymentIntent.id,
        total,
        subtotal,
        shippingCost,
        taxAmount,
        discountAmount,
      };
    }),

  // ── Get shipping rates for address ────────────────────────────
  shippingRates: publicProcedure
    .input(z.object({ countryCode: z.string().length(2) }))
    .query(async ({ ctx, input }) => {
      const zones = await ctx.db.shippingZone.findMany({
        where: {
          tenantId: ctx.tenantId,
          OR: [
            { countries: { has: input.countryCode } },
            { isDefault: true },
          ],
        },
        include: { rates: true },
        orderBy: { isDefault: "asc" },
        take: 1,
      });

      const zone = zones[0];
      return zone?.rates ?? [];
    }),
});

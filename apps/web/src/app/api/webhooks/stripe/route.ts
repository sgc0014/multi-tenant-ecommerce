import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { prisma } from "@saas/db";
import { redis } from "@/lib/redis";
import { sendOrderConfirmation } from "@saas/emails";
import { tenantLogger } from "@/lib/logger";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

// ──────────────────────────────────────────────────────────────
// Stripe webhook handler
// Verifies signature, then processes events
// ──────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env["STRIPE_WEBHOOK_SECRET"]!);
  } catch (err) {
    console.error("[stripe-webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment_intent.succeeded":
        await handlePaymentSuccess(event.data.object as Stripe.PaymentIntent);
        break;
      case "payment_intent.payment_failed":
        await handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;
      case "account.updated":
        await handleAccountUpdated(event.data.object as Stripe.Account);
        break;
      default:
        console.log(`[stripe-webhook] Unhandled event: ${event.type}`);
    }
  } catch (err) {
    console.error(`[stripe-webhook] Error processing ${event.type}:`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// ──────────────────────────────────────────────────────────────
// payment_intent.succeeded → create order, decrement inventory
// ──────────────────────────────────────────────────────────────

async function handlePaymentSuccess(paymentIntent: Stripe.PaymentIntent) {
  const { id: paymentIntentId, metadata, charges } = paymentIntent;
  const { tenantId, idempotencyKey } = metadata as { tenantId: string; idempotencyKey: string };

  const log = tenantLogger(tenantId, { paymentIntentId });
  log.info("Payment succeeded");

  // Idempotency: skip if order already created
  const existingOrder = await prisma.order.findFirst({
    where: { stripePaymentIntentId: paymentIntentId },
  });
  if (existingOrder) {
    log.info("Order already exists, skipping");
    return;
  }

  // Retrieve pending order data from Redis
  const pending = await redis.get<{
    tenantId: string;
    lineItems: Array<{
      productId: string;
      variantId?: string;
      name: string;
      sku?: string | null;
      image?: string | null;
      variantTitle?: string | null;
      price: number;
      quantity: number;
      totalPrice: number;
    }>;
    subtotal: number;
    shippingCost: number;
    taxAmount: number;
    discountAmount: number;
    total: number;
    currency: string;
    shippingAddress: {
      firstName: string; lastName: string; company?: string;
      address1: string; address2?: string; city: string;
      state?: string; postalCode: string; country: string; phone?: string;
    };
    couponCode?: string;
    idempotencyKey: string;
  }>(`pending_order:${paymentIntentId}`);

  if (!pending) {
    log.error("Pending order data not found in Redis");
    return;
  }

  const chargeId = charges?.data[0]?.id;

  // Generate sequential order number
  const orderCount = await prisma.order.count({ where: { tenantId } });
  const orderNumber = `ORD-${String(orderCount + 1).padStart(6, "0")}`;

  // Create order + items in a transaction
  const order = await prisma.$transaction(async (tx) => {
    const newOrder = await tx.order.create({
      data: {
        tenantId,
        orderNumber,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        fulfillmentStatus: "UNFULFILLED",
        subtotal: pending.subtotal,
        shippingCost: pending.shippingCost,
        taxAmount: pending.taxAmount,
        discountAmount: pending.discountAmount,
        total: pending.total,
        currency: pending.currency,
        stripePaymentIntentId: paymentIntentId,
        stripeChargeId: chargeId,
        couponCode: pending.couponCode,
        idempotencyKey: pending.idempotencyKey,
        shippingFirstName: pending.shippingAddress.firstName,
        shippingLastName: pending.shippingAddress.lastName,
        shippingCompany: pending.shippingAddress.company,
        shippingAddress1: pending.shippingAddress.address1,
        shippingAddress2: pending.shippingAddress.address2,
        shippingCity: pending.shippingAddress.city,
        shippingState: pending.shippingAddress.state,
        shippingPostalCode: pending.shippingAddress.postalCode,
        shippingCountry: pending.shippingAddress.country,
        shippingPhone: pending.shippingAddress.phone,
        items: {
          create: pending.lineItems.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            name: item.name,
            sku: item.sku,
            image: item.image,
            variantTitle: item.variantTitle,
            price: item.price,
            quantity: item.quantity,
            totalPrice: item.totalPrice,
          })),
        },
      },
      include: {
        items: true,
        tenant: { include: { store: true } },
      },
    });

    // Decrement inventory
    for (const item of pending.lineItems) {
      if (item.variantId) {
        await tx.productVariant.updateMany({
          where: { id: item.variantId, trackInventory: true },
          data: { inventoryQty: { decrement: item.quantity } },
        });
      } else {
        await tx.product.updateMany({
          where: { id: item.productId, trackInventory: true },
          data: { inventoryQty: { decrement: item.quantity } },
        });
      }
    }

    // Increment coupon usage
    if (pending.couponCode) {
      await tx.coupon.updateMany({
        where: { tenantId, code: pending.couponCode },
        data: { usageCount: { increment: 1 } },
      });
    }

    // Log order event
    await tx.orderEvent.create({
      data: {
        orderId: newOrder.id,
        message: "Order placed and payment confirmed",
        createdBy: "system",
        metadata: { paymentIntentId },
      },
    });

    return newOrder;
  });

  // Clean up Redis
  await redis.del(`pending_order:${paymentIntentId}`);

  // Send confirmation email
  const storeName = order.tenant.store?.name ?? order.tenant.name;
  const email = order.guestEmail ?? order.shippingFirstName;

  if (email && email.includes("@")) {
    await sendOrderConfirmation(email, {
      storeName,
      orderNumber: order.orderNumber,
      customerName: order.shippingFirstName ?? "Customer",
      orderDate: order.createdAt.toLocaleDateString(),
      items: order.items.map((item) => ({
        name: item.name,
        variantTitle: item.variantTitle ?? undefined,
        quantity: item.quantity,
        price: Number(item.price),
        image: item.image ?? undefined,
      })),
      subtotal: Number(order.subtotal),
      shippingCost: Number(order.shippingCost),
      taxAmount: Number(order.taxAmount),
      total: Number(order.total),
      currency: order.currency,
      shippingAddress: {
        firstName: order.shippingFirstName ?? "",
        lastName: order.shippingLastName ?? "",
        address1: order.shippingAddress1 ?? "",
        city: order.shippingCity ?? "",
        state: order.shippingState ?? "",
        postalCode: order.shippingPostalCode ?? "",
        country: order.shippingCountry ?? "",
      },
      orderUrl: `${process.env["NEXT_PUBLIC_APP_URL"]}/orders/${order.id}`,
      supportEmail: order.tenant.store?.email ?? "support@yoursaas.com",
    }).catch((err) => log.error({ err }, "Failed to send order confirmation email"));
  }

  log.info({ orderId: order.id, orderNumber: order.orderNumber }, "Order created");
}

// ──────────────────────────────────────────────────────────────
// payment_intent.payment_failed
// ──────────────────────────────────────────────────────────────

async function handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
  const { tenantId } = paymentIntent.metadata as { tenantId?: string };
  if (tenantId) {
    tenantLogger(tenantId).warn({ paymentIntentId: paymentIntent.id }, "Payment failed");
  }
  // Clean up Redis
  await redis.del(`pending_order:${paymentIntent.id}`);
}

// ──────────────────────────────────────────────────────────────
// account.updated — sync Stripe Connect status
// ──────────────────────────────────────────────────────────────

async function handleAccountUpdated(account: Stripe.Account) {
  await prisma.tenant.updateMany({
    where: { stripeAccountId: account.id },
    data: {
      stripeChargesEnabled: account.charges_enabled,
      stripePayoutsEnabled: account.payouts_enabled,
      stripeOnboardingDone: account.details_submitted,
    },
  });
}

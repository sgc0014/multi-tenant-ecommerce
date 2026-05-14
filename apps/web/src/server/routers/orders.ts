import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure, adminProcedure } from "../trpc";
import {
  updateOrderStatusSchema,
  fulfillOrderSchema,
  refundOrderSchema,
  listOrdersSchema,
} from "@saas/validators";
import { sendOrderConfirmation, sendShippingNotification } from "@saas/emails";
import Stripe from "stripe";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

export const ordersRouter = router({
  // ── Public: get order by id (storefront tracking) ─────────────
  byId: publicProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          items: {
            include: {
              product: { select: { name: true, slug: true } },
              variant: { select: { title: true } },
            },
          },
          events: { orderBy: { createdAt: "desc" }, take: 10 },
        },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });
      // Redact staff notes from public view
      return { ...order, staffNote: undefined };
    }),

  // ── Protected: customer order history ─────────────────────────
  myOrders: protectedProcedure
    .input(z.object({ cursor: z.string().cuid().optional(), limit: z.number().int().min(1).max(50).default(10) }))
    .query(async ({ ctx, input }) => {
      const customerId = ctx.session.user.id;
      const items = await ctx.db.order.findMany({
        where: { tenantId: ctx.tenantId, customerId },
        include: {
          items: { include: { product: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: input.limit + 1,
        cursor: input.cursor ? { id: input.cursor } : undefined,
      });

      let nextCursor: string | undefined;
      if (items.length > input.limit) {
        const next = items.pop();
        nextCursor = next?.id;
      }
      return { items, nextCursor };
    }),

  // ── Admin: list all orders ────────────────────────────────────
  adminList: adminProcedure
    .input(listOrdersSchema)
    .query(async ({ ctx, input }) => {
      const { tenantId } = ctx;
      const { cursor, limit, status, paymentStatus, search, from, to } = input;

      const items = await ctx.db.order.findMany({
        where: {
          tenantId,
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(from || to
            ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } }
            : {}),
          ...(search
            ? {
                OR: [
                  { orderNumber: { contains: search } },
                  { guestEmail: { contains: search, mode: "insensitive" } },
                  { customer: { email: { contains: search, mode: "insensitive" } } },
                ],
              }
            : {}),
        },
        include: {
          customer: { select: { id: true, email: true, firstName: true, lastName: true } },
          items: { select: { id: true, name: true, quantity: true, totalPrice: true } },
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

  // ── Admin: get order detail ───────────────────────────────────
  adminById: adminProcedure
    .input(z.object({ id: z.string().cuid() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          customer: true,
          items: {
            include: {
              product: { select: { name: true, slug: true } },
              variant: true,
            },
          },
          events: { orderBy: { createdAt: "desc" } },
          refunds: { orderBy: { createdAt: "desc" } },
        },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });
      return order;
    }),

  // ── Admin: update order status ────────────────────────────────
  updateStatus: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: updateOrderStatusSchema }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });

      const updated = await ctx.db.order.update({
        where: { id: input.id },
        data: {
          status: input.data.status,
          ...(input.data.staffNote ? { staffNote: input.data.staffNote } : {}),
        },
      });

      // Log event
      await ctx.db.orderEvent.create({
        data: {
          orderId: input.id,
          message: `Status changed to ${input.data.status}`,
          createdBy: ctx.session.user.id,
          metadata: { previousStatus: order.status },
        },
      });

      return updated;
    }),

  // ── Admin: fulfill order ──────────────────────────────────────
  fulfill: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: fulfillOrderSchema }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: {
          customer: { select: { email: true, firstName: true } },
          items: true,
          tenant: { include: { store: true } },
        },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });

      const updated = await ctx.db.order.update({
        where: { id: input.id },
        data: {
          status: "SHIPPED",
          fulfillmentStatus: "FULFILLED",
          trackingNumber: input.data.trackingNumber,
          trackingUrl: input.data.trackingUrl,
          shippingCarrier: input.data.shippingCarrier,
          shippedAt: new Date(),
        },
      });

      await ctx.db.orderEvent.create({
        data: {
          orderId: input.id,
          message: `Order fulfilled${input.data.trackingNumber ? ` — tracking: ${input.data.trackingNumber}` : ""}`,
          createdBy: ctx.session.user.id,
        },
      });

      // Send shipping notification
      if (input.data.notifyCustomer && order.customer?.email) {
        const storeName = order.tenant.store?.name ?? order.tenant.name;
        await sendShippingNotification(order.customer.email, {
          storeName,
          customerName: order.customer.firstName ?? "Customer",
          orderNumber: order.orderNumber,
          trackingNumber: input.data.trackingNumber,
          trackingUrl: input.data.trackingUrl,
          carrier: input.data.shippingCarrier,
          orderUrl: `${process.env["NEXT_PUBLIC_APP_URL"]}/orders/${order.id}`,
        }).catch(console.error);
      }

      return updated;
    }),

  // ── Admin: refund order ───────────────────────────────────────
  refund: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: refundOrderSchema }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: { tenant: { select: { stripeAccountId: true, store: true, name: true } } },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });
      if (!order.stripeChargeId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No charge found for this order" });
      }

      const maxRefundable = Number(order.total) - Number(order.refundedAmount);
      if (input.data.amount > maxRefundable) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maximum refundable amount is ${maxRefundable}`,
        });
      }

      // Issue refund via Stripe
      const refund = await stripe.refunds.create(
        {
          charge: order.stripeChargeId,
          amount: Math.round(input.data.amount * 100),
          reason: "requested_by_customer",
        },
        {
          stripeAccount: order.tenant.stripeAccountId ?? undefined,
          idempotencyKey: `refund-${order.id}-${Date.now()}`,
        }
      );

      const newRefundedAmount = Number(order.refundedAmount) + input.data.amount;
      const isFullRefund = newRefundedAmount >= Number(order.total);

      const [updated] = await ctx.db.$transaction([
        ctx.db.order.update({
          where: { id: input.id },
          data: {
            refundedAmount: newRefundedAmount,
            refundedAt: isFullRefund ? new Date() : undefined,
            status: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
            paymentStatus: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
          },
        }),
        ctx.db.orderRefund.create({
          data: {
            orderId: input.id,
            amount: input.data.amount,
            reason: input.data.reason,
            stripeRefundId: refund.id,
            processedBy: ctx.session.user.id,
          },
        }),
        ctx.db.orderEvent.create({
          data: {
            orderId: input.id,
            message: `Refund of $${input.data.amount} issued`,
            createdBy: ctx.session.user.id,
            metadata: { stripeRefundId: refund.id, amount: input.data.amount },
          },
        }),
      ]);

      return updated;
    }),

  // ── Admin: bulk status update ─────────────────────────────────
  bulkUpdateStatus: adminProcedure
    .input(
      z.object({
        orderIds: z.array(z.string().cuid()).min(1),
        status: z.enum(["CONFIRMED", "PROCESSING", "SHIPPED", "CANCELLED"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await ctx.db.order.updateMany({
        where: { id: { in: input.orderIds }, tenantId: ctx.tenantId },
        data: { status: input.status },
      });
      return { success: true, count: input.orderIds.length };
    }),
});

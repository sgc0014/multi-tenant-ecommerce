import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure } from "../trpc";
import { fulfillOrderSchema, refundOrderSchema, listOrdersSchema } from "@saas/validators";
import { sendShippingNotification } from "@saas/emails";
import Stripe from "stripe";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

export const ordersRouter = router({
  list: adminProcedure
    .input(listOrdersSchema)
    .query(async ({ ctx, input }) => {
      const { cursor, limit, status, paymentStatus, search, from, to } = input;

      const items = await ctx.db.order.findMany({
        where: {
          tenantId: ctx.tenantId,
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(from || to
            ? {
                createdAt: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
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

  byId: adminProcedure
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

  updateStatus: adminProcedure
    .input(
      z.object({
        id: z.string().cuid(),
        status: z.enum(["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"]),
        staffNote: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });

      const updated = await ctx.db.order.update({
        where: { id: input.id },
        data: {
          status: input.status,
          ...(input.staffNote ? { staffNote: input.staffNote } : {}),
        },
      });

      await ctx.db.orderEvent.create({
        data: {
          orderId: input.id,
          message: `Status changed to ${input.status}`,
          createdBy: ctx.session.user.id,
          metadata: { previousStatus: order.status },
        },
      });

      return updated;
    }),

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

      if (input.data.notifyCustomer && order.customer?.email) {
        const storeName = order.tenant.store?.name ?? order.tenant.name;
        await sendShippingNotification(order.customer.email, {
          storeName,
          customerName: order.customer.firstName ?? "Customer",
          orderNumber: order.orderNumber,
          trackingNumber: input.data.trackingNumber,
          trackingUrl: input.data.trackingUrl,
          carrier: input.data.shippingCarrier,
          orderUrl: `${process.env["NEXT_PUBLIC_WEB_URL"]}/orders/${order.id}`,
        }).catch(console.error);
      }

      return updated;
    }),

  refund: adminProcedure
    .input(z.object({ id: z.string().cuid(), data: refundOrderSchema }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.order.findFirst({
        where: { id: input.id, tenantId: ctx.tenantId },
        include: { tenant: { select: { stripeAccountId: true } } },
      });
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });
      if (!order.stripeChargeId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "No charge found for this order" });
      }

      const maxRefundable = Number(order.total) - Number(order.refundedAmount);
      if (input.data.amount > maxRefundable) {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Max refundable: ${maxRefundable}` });
      }

      const stripeRefund = await stripe.refunds.create(
        {
          charge: order.stripeChargeId,
          amount: Math.round(input.data.amount * 100),
          reason: "requested_by_customer",
        },
        { stripeAccount: order.tenant.stripeAccountId ?? undefined }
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
            stripeRefundId: stripeRefund.id,
            processedBy: ctx.session.user.id,
          },
        }),
        ctx.db.orderEvent.create({
          data: {
            orderId: input.id,
            message: `Refund of $${input.data.amount} issued`,
            createdBy: ctx.session.user.id,
            metadata: { stripeRefundId: stripeRefund.id, amount: input.data.amount },
          },
        }),
      ]);

      return updated;
    }),
});

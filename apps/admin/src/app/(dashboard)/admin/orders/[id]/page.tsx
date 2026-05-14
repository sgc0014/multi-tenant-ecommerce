import { notFound } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Separator } from "@saas/ui";
import { formatCurrency, formatDate } from "@saas/ui";
import OrderActions from "@/components/admin/order-actions";

export default async function OrderDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user.tenantId ?? "";

  const order = await prisma.order.findFirst({
    where: { id: params.id, tenantId },
    include: {
      customer: true,
      items: {
        include: {
          product: { select: { name: true, slug: true } },
          variant: { select: { title: true } },
        },
      },
      events: { orderBy: { createdAt: "desc" }, take: 20 },
      refunds: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!order) notFound();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin/orders" className="text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold">Order {order.orderNumber}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant={order.paymentStatus === "PAID" ? "success" : "warning"}>
            {order.paymentStatus}
          </Badge>
          <Badge variant="default">{order.status}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Items + Summary */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Order Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-sm">
                    <div>
                      <Link href={`/admin/products`} className="font-medium hover:underline">
                        {item.name}
                      </Link>
                      {item.variantTitle && (
                        <p className="text-xs text-muted-foreground">{item.variantTitle}</p>
                      )}
                      {item.sku && (
                        <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p>{formatCurrency(Number(item.price))} × {item.quantity}</p>
                      <p className="font-medium">{formatCurrency(Number(item.totalPrice))}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Separator className="my-4" />
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(Number(order.subtotal))}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping</span>
                  <span>{formatCurrency(Number(order.shippingCost))}</span>
                </div>
                {Number(order.taxAmount) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tax</span>
                    <span>{formatCurrency(Number(order.taxAmount))}</span>
                  </div>
                )}
                {Number(order.discountAmount) > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                    <span>-{formatCurrency(Number(order.discountAmount))}</span>
                  </div>
                )}
                <Separator />
                <div className="flex justify-between font-semibold text-base">
                  <span>Total</span>
                  <span>{formatCurrency(Number(order.total))}</span>
                </div>
                {Number(order.refundedAmount) > 0 && (
                  <div className="flex justify-between text-destructive text-xs">
                    <span>Refunded</span>
                    <span>-{formatCurrency(Number(order.refundedAmount))}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Order Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Order Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {order.events.length === 0 ? (
                <p className="text-sm text-muted-foreground">No events yet.</p>
              ) : (
                <div className="relative pl-4 space-y-4">
                  {order.events.map((event, i) => (
                    <div key={event.id} className="relative">
                      <div className="absolute -left-4 top-1.5 h-2 w-2 rounded-full bg-primary" />
                      {i < order.events.length - 1 && (
                        <div className="absolute -left-3.5 top-4 w-px h-full bg-border" />
                      )}
                      <p className="text-sm font-medium">{event.message}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(event.createdAt, { hour: "2-digit", minute: "2-digit" })}
                        {event.createdBy && event.createdBy !== "system" && ` by ${event.createdBy}`}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Customer + Actions */}
        <div className="space-y-6">
          {/* Customer */}
          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-2">
              {order.customer ? (
                <>
                  <Link href={`/admin/customers/${order.customer.id}`} className="font-medium hover:underline">
                    {order.customer.firstName} {order.customer.lastName}
                  </Link>
                  <p className="text-muted-foreground">{order.customer.email}</p>
                </>
              ) : (
                <p className="text-muted-foreground">{order.guestEmail ?? "Guest"}</p>
              )}
            </CardContent>
          </Card>

          {/* Shipping Address */}
          <Card>
            <CardHeader><CardTitle>Shipping Address</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1 text-muted-foreground">
              <p>{order.shippingFirstName} {order.shippingLastName}</p>
              <p>{order.shippingAddress1}{order.shippingAddress2 ? `, ${order.shippingAddress2}` : ""}</p>
              <p>{order.shippingCity}, {order.shippingState} {order.shippingPostalCode}</p>
              <p>{order.shippingCountry}</p>
              {order.trackingNumber && (
                <div className="pt-2 border-t mt-2">
                  <p className="font-medium text-foreground">Tracking</p>
                  {order.trackingUrl ? (
                    <a href={order.trackingUrl} target="_blank" rel="noopener" className="text-primary hover:underline">
                      {order.trackingNumber}
                    </a>
                  ) : (
                    <p>{order.trackingNumber}</p>
                  )}
                  {order.shippingCarrier && <p>{order.shippingCarrier}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <OrderActions order={order} />
        </div>
      </div>
    </div>
  );
}

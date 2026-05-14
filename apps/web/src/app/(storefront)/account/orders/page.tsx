import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { headers } from "next/headers";
import { formatDate, formatCurrency } from "@saas/ui";
import Link from "next/link";
import { Package, ChevronRight } from "lucide-react";

export const metadata: Metadata = { title: "My Orders" };

const statusColors: Record<string, string> = {
  PENDING: "text-yellow-700 bg-yellow-50 border-yellow-200",
  CONFIRMED: "text-blue-700 bg-blue-50 border-blue-200",
  PROCESSING: "text-blue-700 bg-blue-50 border-blue-200",
  SHIPPED: "text-purple-700 bg-purple-50 border-purple-200",
  DELIVERED: "text-green-700 bg-green-50 border-green-200",
  CANCELLED: "text-red-700 bg-red-50 border-red-200",
  REFUNDED: "text-red-700 bg-red-50 border-red-200",
};

export default async function OrdersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login?callbackUrl=/account/orders");

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const orders = await prisma.order.findMany({
    where: { tenantId, customer: { email: session.user.email! } },
    include: {
      items: {
        include: {
          product: { select: { name: true, slug: true } },
        },
        take: 3,
      },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="container py-10 max-w-3xl">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/account" className="text-muted-foreground hover:text-foreground text-sm">
          Account
        </Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <span className="font-semibold">My Orders</span>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-20">
          <Package className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-40" />
          <h2 className="text-xl font-semibold mb-2">No orders yet</h2>
          <p className="text-muted-foreground mb-6">When you place orders, they'll appear here.</p>
          <Link
            href="/"
            className="inline-flex items-center px-6 py-3 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="block rounded-xl border p-5 hover:border-primary/50 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <p className="font-mono font-semibold">#{order.orderNumber}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Placed {formatDate(order.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatCurrency(Number(order.total))}</p>
                  <span
                    className={`inline-block text-xs px-2 py-0.5 rounded border font-medium mt-1 ${
                      statusColors[order.status] ?? "text-muted-foreground bg-muted border-border"
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                {order.items.map((item) => (
                  <div key={item.id} className="text-sm text-muted-foreground flex justify-between">
                    <span>
                      {item.product?.name ?? item.name} × {item.quantity}
                    </span>
                    <span>{formatCurrency(Number(item.totalPrice))}</span>
                  </div>
                ))}
                {order._count.items > 3 && (
                  <p className="text-xs text-muted-foreground">
                    +{order._count.items - 3} more item{order._count.items - 3 > 1 ? "s" : ""}
                  </p>
                )}
              </div>

              {order.trackingNumber && (
                <div className="mt-3 pt-3 border-t text-xs text-muted-foreground">
                  Tracking: <span className="font-mono">{order.trackingNumber}</span>
                  {order.shippingCarrier && ` via ${order.shippingCarrier}`}
                </div>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { headers } from "next/headers";
import { formatDate, formatCurrency } from "@saas/ui";
import Link from "next/link";
import { Package, MapPin, User, LogOut } from "lucide-react";

export const metadata: Metadata = { title: "My Account" };

export default async function AccountPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login?callbackUrl=/account");

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const [customer, recentOrders] = await Promise.all([
    prisma.customer.findFirst({
      where: { tenantId, email: session.user.email! },
      include: { addresses: { where: { isDefault: true }, take: 1 } },
    }),
    prisma.order.findMany({
      where: { tenantId, customer: { email: session.user.email! } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        total: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
  ]);

  const statusColors: Record<string, string> = {
    PENDING: "text-yellow-600 bg-yellow-50",
    CONFIRMED: "text-blue-600 bg-blue-50",
    PROCESSING: "text-blue-600 bg-blue-50",
    SHIPPED: "text-purple-600 bg-purple-50",
    DELIVERED: "text-green-600 bg-green-50",
    CANCELLED: "text-red-600 bg-red-50",
  };

  return (
    <div className="container py-10 max-w-4xl">
      <h1 className="text-2xl font-bold mb-8">My Account</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Sidebar */}
        <aside className="md:col-span-1 space-y-2">
          {[
            { href: "/account", label: "Overview", icon: User },
            { href: "/account/orders", label: "My Orders", icon: Package },
            { href: "/account/addresses", label: "Addresses", icon: MapPin },
          ].map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted font-medium text-sm transition-colors"
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
          <form action="/api/auth/signout" method="POST">
            <button
              type="submit"
              className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-muted font-medium text-sm transition-colors text-destructive w-full text-left"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </form>
        </aside>

        {/* Main */}
        <div className="md:col-span-2 space-y-6">
          {/* Profile card */}
          <div className="rounded-xl border p-6">
            <h2 className="font-semibold mb-4">Profile</h2>
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">
                {session.user.name?.charAt(0)?.toUpperCase() ?? "?"}
              </div>
              <div>
                <p className="font-medium">{session.user.name}</p>
                <p className="text-muted-foreground text-sm">{session.user.email}</p>
                {customer?.phone && (
                  <p className="text-muted-foreground text-sm">{customer.phone}</p>
                )}
              </div>
            </div>
          </div>

          {/* Default address */}
          {customer?.addresses[0] && (
            <div className="rounded-xl border p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold">Default Address</h2>
                <Link href="/account/addresses" className="text-sm text-primary hover:underline">
                  Manage
                </Link>
              </div>
              <address className="text-sm text-muted-foreground not-italic space-y-0.5">
                <p className="font-medium text-foreground">
                  {customer.addresses[0].firstName} {customer.addresses[0].lastName}
                </p>
                <p>{customer.addresses[0].address1}</p>
                {customer.addresses[0].address2 && <p>{customer.addresses[0].address2}</p>}
                <p>
                  {customer.addresses[0].city}, {customer.addresses[0].state}{" "}
                  {customer.addresses[0].postalCode}
                </p>
                <p>{customer.addresses[0].country}</p>
              </address>
            </div>
          )}

          {/* Recent orders */}
          <div className="rounded-xl border p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Recent Orders</h2>
              <Link href="/account/orders" className="text-sm text-primary hover:underline">
                View all
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No orders yet</p>
                <Link href="/" className="text-primary text-sm hover:underline mt-2 inline-block">
                  Start shopping →
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/orders/${order.id}`}
                    className="flex items-center justify-between py-3 border-b last:border-0 hover:text-primary transition-colors"
                  >
                    <div>
                      <p className="font-medium font-mono text-sm">#{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {order._count.items} item{order._count.items !== 1 ? "s" : ""} ·{" "}
                        {formatDate(order.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium">{formatCurrency(Number(order.total))}</p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          statusColors[order.status] ?? "text-muted-foreground bg-muted"
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

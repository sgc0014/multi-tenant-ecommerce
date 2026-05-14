import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { formatCurrency } from "@saas/ui";
import {
  Card, CardContent, CardHeader, CardTitle, CardDescription,
} from "@saas/ui";
import { Badge } from "@saas/ui";
import { TrendingUp, TrendingDown, ShoppingCart, Users, DollarSign, Package } from "lucide-react";
import RevenueChart from "@/components/admin/revenue-chart";
import Link from "next/link";

function ChangeIndicator({ value }: { value: number }) {
  const isPositive = value >= 0;
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${isPositive ? "text-green-600" : "text-destructive"}`}>
      {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user.tenantId ?? "";

  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const since60 = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);

  const [
    revCurrent,
    revPrevious,
    ordersCurrent,
    ordersPrevious,
    customerCount,
    newCustomers,
    recentOrders,
    lowStockProducts,
    revenueByDay,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { tenantId, paymentStatus: "PAID", createdAt: { gte: since30 } },
      _sum: { total: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { tenantId, paymentStatus: "PAID", createdAt: { gte: since60, lt: since30 } },
      _sum: { total: true },
      _count: true,
    }),
    prisma.order.count({ where: { tenantId, createdAt: { gte: since30 } } }),
    prisma.order.count({ where: { tenantId, createdAt: { gte: since60, lt: since30 } } }),
    prisma.customer.count({ where: { tenantId } }),
    prisma.customer.count({ where: { tenantId, createdAt: { gte: since30 } } }),
    prisma.order.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true, orderNumber: true, total: true, status: true, createdAt: true,
        customer: { select: { email: true, firstName: true, lastName: true } },
        guestEmail: true, _count: { select: { items: true } },
      },
    }),
    prisma.product.findMany({
      where: { tenantId, status: "ACTIVE", trackInventory: true, inventoryQty: { lte: 5 } },
      include: { images: { where: { isPrimary: true }, take: 1 } },
      orderBy: { inventoryQty: "asc" },
      take: 5,
    }),
    prisma.order.findMany({
      where: { tenantId, paymentStatus: "PAID", createdAt: { gte: since30 } },
      select: { total: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const revenue = Number(revCurrent._sum.total ?? 0);
  const prevRevenue = Number(revPrevious._sum.total ?? 0);
  const revenueChange = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : 0;
  const ordersChange = ordersPrevious > 0 ? ((ordersCurrent - ordersPrevious) / ordersPrevious) * 100 : 0;

  // Group revenue by day for chart
  const chartData = (() => {
    const map = new Map<string, number>();
    for (const o of revenueByDay) {
      const day = o.createdAt.toISOString().split("T")[0]!;
      map.set(day, (map.get(day) ?? 0) + Number(o.total));
    }
    return Array.from(map.entries()).map(([date, revenue]) => ({ date, revenue }));
  })();

  const statusColors: Record<string, "default" | "success" | "warning" | "destructive" | "info"> = {
    PENDING: "warning",
    CONFIRMED: "info",
    PROCESSING: "info",
    SHIPPED: "default",
    DELIVERED: "success",
    CANCELLED: "destructive",
    REFUNDED: "destructive",
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Last 30 days overview</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(revenue)}</p>
            <ChangeIndicator value={revenueChange} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Orders</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{ordersCurrent}</p>
            <ChangeIndicator value={ordersChange} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{customerCount}</p>
            <span className="text-xs text-muted-foreground">+{newCustomers} this month</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Avg. Order</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {formatCurrency(revCurrent._count > 0 ? revenue / revCurrent._count : 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Revenue Chart + Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Revenue (30 days)</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={chartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Orders</CardTitle>
            <CardDescription>
              <Link href="/admin/orders" className="text-xs hover:underline">View all</Link>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentOrders.map((order) => (
              <div key={order.id} className="flex items-start justify-between text-sm">
                <div>
                  <Link href={`/admin/orders/${order.id}`} className="font-medium hover:underline">
                    {order.orderNumber}
                  </Link>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {order.customer?.email ?? order.guestEmail ?? "Guest"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{formatCurrency(Number(order.total))}</p>
                  <Badge variant={statusColors[order.status] ?? "default"} className="text-xs mt-0.5">
                    {order.status}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Low Stock */}
      {lowStockProducts.length > 0 && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="text-destructive">Low Stock Alert</CardTitle>
            <CardDescription>Products with 5 or fewer units remaining</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <Link href={`/admin/products/${p.id}`} className="font-medium hover:underline">
                    {p.name}
                  </Link>
                  <Badge variant={p.inventoryQty === 0 ? "destructive" : "warning"}>
                    {p.inventoryQty === 0 ? "Out of stock" : `${p.inventoryQty} left`}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

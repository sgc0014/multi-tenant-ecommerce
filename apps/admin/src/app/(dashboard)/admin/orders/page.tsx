import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import Link from "next/link";
import { Button, Badge } from "@saas/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import { formatCurrency, formatDate } from "@saas/ui";

const statusColors: Record<string, "default" | "success" | "warning" | "destructive" | "info"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PROCESSING: "info",
  SHIPPED: "default",
  DELIVERED: "success",
  CANCELLED: "destructive",
  REFUNDED: "destructive",
  PARTIALLY_REFUNDED: "warning",
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { status?: string; search?: string };
}) {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user.tenantId ?? "";

  const orders = await prisma.order.findMany({
    where: {
      tenantId,
      ...(searchParams.status ? { status: searchParams.status as "PENDING" } : {}),
      ...(searchParams.search
        ? {
            OR: [
              { orderNumber: { contains: searchParams.search } },
              { guestEmail: { contains: searchParams.search, mode: "insensitive" } },
              { customer: { email: { contains: searchParams.search, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      customer: { select: { email: true, firstName: true, lastName: true } },
      _count: { select: { items: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Orders</h1>
      </div>

      {/* Status filters */}
      <div className="flex gap-2 flex-wrap">
        {["", "PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"].map((s) => (
          <Link
            key={s}
            href={s ? `/admin/orders?status=${s}` : "/admin/orders"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${(searchParams.status ?? "") === s ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}
          >
            {s || "All"}
          </Link>
        ))}
      </div>

      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  No orders yet.
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">
                    <Link href={`/admin/orders/${order.id}`} className="hover:underline">
                      {order.orderNumber}
                    </Link>
                  </TableCell>
                  <TableCell className="text-sm">
                    {order.customer?.email ?? order.guestEmail ?? "Guest"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(order.createdAt)}
                  </TableCell>
                  <TableCell className="text-sm">{order._count.items}</TableCell>
                  <TableCell className="font-medium">
                    {formatCurrency(Number(order.total))}
                  </TableCell>
                  <TableCell>
                    <Badge variant={order.paymentStatus === "PAID" ? "success" : order.paymentStatus === "FAILED" ? "destructive" : "warning"}>
                      {order.paymentStatus}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusColors[order.status] ?? "default"}>
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/admin/orders/${order.id}`}>View</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import Link from "next/link";
import {
  formatDate, formatCurrency, Badge,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@saas/ui";
import { ArrowLeft, Mail, MapPin, ShoppingBag, Star } from "lucide-react";

interface Props { params: { id: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await prisma.customer.findUnique({ where: { id: params.id }, select: { firstName: true, lastName: true } });
  return { title: c ? `${c.firstName} ${c.lastName}` : "Customer" };
}

export default async function CustomerDetailPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const [customer, totalSpent] = await Promise.all([
    prisma.customer.findFirst({
      where: { id: params.id, tenantId: session.user.tenantId },
      include: {
        addresses: true,
        orders: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true,
            orderNumber: true,
            status: true,
            total: true,
            createdAt: true,
            paymentStatus: true,
          },
        },
        _count: { select: { orders: true } },
      },
    }),
    prisma.order.aggregate({
      where: {
        customerId: params.id,
        tenantId: session.user.tenantId,
        paymentStatus: "PAID",
      },
      _sum: { total: true },
    }),
  ]);

  if (!customer) notFound();

  const statusVariant: Record<string, "default" | "success" | "warning" | "destructive" | "info"> = {
    PENDING: "warning",
    CONFIRMED: "info",
    PROCESSING: "info",
    SHIPPED: "default",
    DELIVERED: "success",
    CANCELLED: "destructive",
    REFUNDED: "destructive",
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <Link href="/admin/customers" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold">
            {customer.firstName} {customer.lastName}
          </h1>
          <p className="text-muted-foreground text-sm">
            Customer since {formatDate(customer.createdAt)}
          </p>
        </div>
        <Badge variant={customer.isActive ? "success" : "destructive"} className="ml-auto">
          {customer.isActive ? "Active" : "Suspended"}
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <ShoppingBag className="h-4 w-4" /> Total Orders
          </div>
          <p className="text-2xl font-bold">{customer._count.orders}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Star className="h-4 w-4" /> Total Spent
          </div>
          <p className="text-2xl font-bold">
            {formatCurrency(Number(totalSpent._sum.total ?? 0))}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Mail className="h-4 w-4" /> Email
          </div>
          <p className="text-sm font-medium truncate">{customer.email}</p>
          {customer.phone && (
            <p className="text-xs text-muted-foreground">{customer.phone}</p>
          )}
        </div>
      </div>

      {/* Addresses */}
      {customer.addresses.length > 0 && (
        <div className="rounded-xl border bg-card p-4">
          <h2 className="font-semibold mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4" /> Saved Addresses
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {customer.addresses.map((addr) => (
              <div key={addr.id} className="text-sm border rounded-lg p-3 space-y-0.5">
                {addr.isDefault && <Badge variant="default" className="mb-2 text-xs">Default</Badge>}
                <p className="font-medium">{addr.firstName} {addr.lastName}</p>
                <p className="text-muted-foreground">{addr.address1}</p>
                {addr.address2 && <p className="text-muted-foreground">{addr.address2}</p>}
                <p className="text-muted-foreground">
                  {addr.city}, {addr.state} {addr.postalCode}
                </p>
                <p className="text-muted-foreground">{addr.country}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Orders */}
      <div className="rounded-xl border bg-background">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Recent Orders</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customer.orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell>
                  <Link href={`/admin/orders/${order.id}`} className="font-mono text-sm hover:underline">
                    #{order.orderNumber}
                  </Link>
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariant[order.status] ?? "default"}>
                    {order.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge variant={order.paymentStatus === "PAID" ? "success" : "warning"}>
                    {order.paymentStatus}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-medium">
                  {formatCurrency(Number(order.total))}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {formatDate(order.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { formatDate, formatCurrency, Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import { Users, TrendingUp, ShoppingBag } from "lucide-react";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string; page?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const tenantId = session.user.tenantId;
  const search = searchParams.q ?? "";
  const page = parseInt(searchParams.page ?? "1");
  const pageSize = 20;

  const [customers, totalCount, stats] = await Promise.all([
    prisma.customer.findMany({
      where: {
        tenantId,
        ...(search
          ? {
              OR: [
                { email: { contains: search, mode: "insensitive" } },
                { firstName: { contains: search, mode: "insensitive" } },
                { lastName: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: "desc" },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    prisma.customer.count({ where: { tenantId } }),
    Promise.all([
      prisma.customer.count({ where: { tenantId } }),
      prisma.customer.count({
        where: {
          tenantId,
          createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.order.aggregate({
        where: { tenantId, paymentStatus: "PAID" },
        _avg: { total: true },
      }),
    ]),
  ]);

  const [totalCustomers, newThisMonth, avgOrder] = stats;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Customers</h1>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Users className="h-4 w-4" /> Total Customers
          </div>
          <p className="text-2xl font-bold">{totalCustomers.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <TrendingUp className="h-4 w-4" /> New This Month
          </div>
          <p className="text-2xl font-bold">{newThisMonth.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <ShoppingBag className="h-4 w-4" /> Avg Order Value
          </div>
          <p className="text-2xl font-bold">
            {formatCurrency(Number(avgOrder._avg.total ?? 0))}
          </p>
        </div>
      </div>

      {/* Search */}
      <form className="flex gap-2" method="GET">
        <input
          name="q"
          defaultValue={search}
          className="flex h-9 w-full max-w-sm rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          placeholder="Search by name or email..."
        />
        <button
          type="submit"
          className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium"
        >
          Search
        </button>
      </form>

      {/* Table */}
      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Email</TableHead>
              <TableHead className="text-right">Orders</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((customer) => (
              <TableRow key={customer.id}>
                <TableCell>
                  <Link
                    href={`/admin/customers/${customer.id}`}
                    className="font-medium hover:underline"
                  >
                    {customer.firstName} {customer.lastName}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">{customer.email}</TableCell>
                <TableCell className="text-right">{customer._count.orders}</TableCell>
                <TableCell>
                  <Badge variant={customer.isActive ? "success" : "destructive"}>
                    {customer.isActive ? "Active" : "Suspended"}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {formatDate(customer.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalCount > pageSize && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link
                href={`?q=${search}&page=${page - 1}`}
                className="px-3 py-1.5 rounded-md border hover:bg-muted"
              >
                Previous
              </Link>
            )}
            {page * pageSize < totalCount && (
              <Link
                href={`?q=${search}&page=${page + 1}`}
                className="px-3 py-1.5 rounded-md border hover:bg-muted"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

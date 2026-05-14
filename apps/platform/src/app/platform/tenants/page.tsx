import { prisma } from "@saas/db";
import Link from "next/link";
import { Button, Badge } from "@saas/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import { formatDate } from "@saas/ui";
import TenantActions from "@/components/tenant-actions";

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: { status?: string; plan?: string; search?: string };
}) {
  const tenants = await prisma.tenant.findMany({
    where: {
      ...(searchParams.status ? { status: searchParams.status as "ACTIVE" } : {}),
      ...(searchParams.search
        ? {
            OR: [
              { name: { contains: searchParams.search, mode: "insensitive" } },
              { slug: { contains: searchParams.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      plan: { select: { displayName: true, name: true } },
      _count: { select: { orders: true, products: true, customers: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Tenants</h1>
        <p className="text-sm text-muted-foreground">{tenants.length} total</p>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {["", "ACTIVE", "SUSPENDED", "PENDING"].map((s) => (
          <Link
            key={s}
            href={s ? `/platform/tenants?status=${s}` : "/platform/tenants"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border ${(searchParams.status ?? "") === s ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
          >
            {s || "All"}
          </Link>
        ))}
      </div>

      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tenant</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Orders</TableHead>
              <TableHead>Stripe</TableHead>
              <TableHead>Created</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenants.map((t) => (
              <TableRow key={t.id}>
                <TableCell>
                  <div>
                    <Link href={`/platform/tenants/${t.id}`} className="font-medium hover:underline">
                      {t.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{t.slug}.yoursaas.com</p>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{t.plan?.displayName}</TableCell>
                <TableCell>
                  <Badge variant={
                    t.status === "ACTIVE" ? "success" :
                    t.status === "SUSPENDED" ? "destructive" : "warning"
                  }>
                    {t.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">{t._count.orders}</TableCell>
                <TableCell>
                  {t.stripeChargesEnabled ? (
                    <Badge variant="success">Connected</Badge>
                  ) : (
                    <Badge variant="warning">Pending</Badge>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatDate(t.createdAt)}
                </TableCell>
                <TableCell>
                  <TenantActions tenantId={t.id} currentStatus={t.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

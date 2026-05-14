import { prisma } from "@saas/db";
import { formatCurrency } from "@saas/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@saas/ui";
import { Building2, DollarSign, Users, TrendingUp } from "lucide-react";

export default async function PlatformOverview() {
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalTenants,
    activeTenants,
    newTenants,
    platformRevenue,
    planBreakdown,
    recentTenants,
  ] = await Promise.all([
    prisma.tenant.count(),
    prisma.tenant.count({ where: { status: "ACTIVE" } }),
    prisma.tenant.count({ where: { createdAt: { gte: since30 } } }),
    // Platform fee revenue (2.5% of all paid orders)
    prisma.order.aggregate({
      where: { paymentStatus: "PAID", createdAt: { gte: since30 } },
      _sum: { total: true },
    }),
    prisma.tenant.groupBy({
      by: ["planId"],
      _count: true,
      where: { status: "ACTIVE" },
    }),
    prisma.tenant.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { plan: { select: { displayName: true } } },
      select: {
        id: true, name: true, slug: true, status: true, createdAt: true,
        stripeChargesEnabled: true, plan: true,
      },
    }),
  ]);

  const gmv = Number(platformRevenue._sum.total ?? 0);
  const platformFee = gmv * 0.025;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Platform Overview</h1>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{totalTenants}</p>
            <p className="text-xs text-muted-foreground">{activeTenants} active</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">New (30d)</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{newTenants}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Platform GMV</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(gmv)}</p>
            <p className="text-xs text-muted-foreground">Last 30 days</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Platform Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatCurrency(platformFee)}</p>
            <p className="text-xs text-muted-foreground">2.5% application fee</p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Tenants */}
      <Card>
        <CardHeader><CardTitle>Recent Signups</CardTitle></CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentTenants.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium">{t.name}</span>
                  <span className="text-muted-foreground ml-2">{t.slug}.yoursaas.com</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-muted-foreground">{t.plan?.displayName}</span>
                  <span className={`px-2 py-0.5 rounded-full font-medium ${t.status === "ACTIVE" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}>
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

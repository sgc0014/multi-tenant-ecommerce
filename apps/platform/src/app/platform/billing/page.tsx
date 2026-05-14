import { Metadata } from "next";
import { prisma } from "@saas/db";
import { formatDate } from "@saas/ui";
import { DollarSign, TrendingUp, Users, CreditCard, CheckCircle, AlertCircle } from "lucide-react";

export const metadata: Metadata = { title: "Platform Billing" };

export default async function PlatformBillingPage() {
  const [plans, tenantStats, recentSubscriptions] = await Promise.all([
    prisma.plan.findMany({ orderBy: { price: "asc" } }),
    prisma.tenant.groupBy({
      by: ["planId"],
      where: { status: "ACTIVE" },
      _count: { id: true },
    }),
    prisma.tenant.findMany({
      where: { status: "ACTIVE", subscriptionId: { not: null } },
      include: { plan: { select: { displayName: true, price: true } } },
      orderBy: { currentPeriodEnd: "asc" },
      take: 20,
    }),
  ]);

  // Build plan map
  const planMap = Object.fromEntries(plans.map((p) => [p.id, p]));

  // MRR = sum of active tenant plan prices
  const mrr = tenantStats.reduce((acc, stat) => {
    const plan = planMap[stat.planId];
    return acc + (plan ? Number(plan.price) * stat._count.id : 0);
  }, 0);

  const totalActiveTeants = tenantStats.reduce((acc, s) => acc + s._count.id, 0);

  const expiringSoon = recentSubscriptions.filter((t) => {
    if (!t.currentPeriodEnd) return false;
    const daysLeft = Math.ceil(
      (new Date(t.currentPeriodEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    return daysLeft <= 7 && daysLeft >= 0;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Billing Overview</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Platform revenue and subscription management.
        </p>
      </div>

      {/* MRR stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Monthly Recurring Revenue",
            value: `$${mrr.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
            icon: DollarSign,
            sub: "active subscriptions",
          },
          {
            label: "Annual Run Rate",
            value: `$${(mrr * 12).toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
            icon: TrendingUp,
            sub: "projected ARR",
          },
          {
            label: "Active Tenants",
            value: totalActiveTeants.toString(),
            icon: Users,
            sub: "across all plans",
          },
          {
            label: "Expiring Soon",
            value: expiringSoon.length.toString(),
            icon: AlertCircle,
            sub: "within 7 days",
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <stat.icon className="h-4 w-4" />
              {stat.label}
            </div>
            <p className="text-2xl font-bold">{stat.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Plan breakdown */}
      <div className="rounded-xl border bg-background">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Revenue by Plan</h2>
        </div>
        <div className="divide-y">
          {plans.map((plan) => {
            const stat = tenantStats.find((s) => s.planId === plan.id);
            const count = stat?._count.id ?? 0;
            const planRevenue = Number(plan.price) * count;
            const pct = mrr > 0 ? (planRevenue / mrr) * 100 : 0;

            return (
              <div key={plan.id} className="px-4 py-3 flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{plan.displayName}</span>
                      <span className="text-xs text-muted-foreground">
                        ${Number(plan.price).toFixed(2)}/mo
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-medium">
                        ${planRevenue.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {count} tenant{count !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expiring subscriptions */}
      {expiringSoon.length > 0 && (
        <div className="rounded-xl border bg-background">
          <div className="p-4 border-b flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-yellow-500" />
            <h2 className="font-semibold">Expiring Within 7 Days</h2>
          </div>
          <div className="divide-y">
            {expiringSoon.map((t) => {
              const daysLeft = t.currentPeriodEnd
                ? Math.ceil((new Date(t.currentPeriodEnd).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                : null;
              return (
                <div key={t.id} className="px-4 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.slug}.yoursaas.com</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{t.plan?.displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {daysLeft !== null
                        ? daysLeft === 0
                          ? "Expires today"
                          : `${daysLeft} day${daysLeft !== 1 ? "s" : ""} left`
                        : "Unknown"}{" "}
                      {t.currentPeriodEnd && `(${formatDate(t.currentPeriodEnd)})`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent subscriptions table */}
      <div className="rounded-xl border bg-background">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Active Subscriptions</h2>
        </div>
        <div className="divide-y">
          {recentSubscriptions.length === 0 ? (
            <p className="text-muted-foreground text-sm p-8 text-center">
              No active subscriptions.
            </p>
          ) : (
            recentSubscriptions.map((t) => (
              <div key={t.id} className="px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold">
                    {t.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{t.subscriptionId}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm">{t.plan?.displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      ${Number(t.plan?.price ?? 0).toFixed(2)}/mo
                    </p>
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="text-xs text-muted-foreground">
                      {t.currentPeriodEnd ? `Renews ${formatDate(t.currentPeriodEnd)}` : "No renewal date"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-green-600">
                    <CheckCircle className="h-4 w-4" />
                    <CreditCard className="h-4 w-4" />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

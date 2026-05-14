"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@saas/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@saas/ui";
import { formatCurrency } from "@saas/ui";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, FunnelChart, Funnel, LabelList,
} from "recharts";

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data: dashboard } = trpc.analytics.dashboard.useQuery({ days });
  const { data: revenueData } = trpc.analytics.revenueOverTime.useQuery({
    from: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    to: new Date().toISOString(),
    granularity: "day",
  });
  const { data: funnel } = trpc.analytics.conversionFunnel.useQuery({ days });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs rounded-lg border font-medium ${days === d ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* KPIs */}
      {dashboard && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">Revenue</p>
              <p className="text-2xl font-bold">{formatCurrency(dashboard.revenue)}</p>
              <p className={`text-xs mt-1 ${dashboard.revenueChange >= 0 ? "text-green-600" : "text-destructive"}`}>
                {dashboard.revenueChange >= 0 ? "+" : ""}{dashboard.revenueChange.toFixed(1)}% vs prev period
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">Orders</p>
              <p className="text-2xl font-bold">{dashboard.orders}</p>
              <p className={`text-xs mt-1 ${dashboard.ordersChange >= 0 ? "text-green-600" : "text-destructive"}`}>
                {dashboard.ordersChange >= 0 ? "+" : ""}{dashboard.ordersChange.toFixed(1)}%
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">Customers</p>
              <p className="text-2xl font-bold">{dashboard.customers}</p>
              <p className="text-xs text-muted-foreground mt-1">+{dashboard.newCustomers} new</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <p className="text-xs text-muted-foreground">Avg Order</p>
              <p className="text-2xl font-bold">
                {formatCurrency(dashboard.orders > 0 ? dashboard.revenue / dashboard.orders : 0)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="revenue">
        <TabsList>
          <TabsTrigger value="revenue">Revenue</TabsTrigger>
          <TabsTrigger value="funnel">Conversion Funnel</TabsTrigger>
          <TabsTrigger value="products">Top Products</TabsTrigger>
        </TabsList>

        <TabsContent value="revenue">
          <Card>
            <CardHeader><CardTitle>Revenue Over Time</CardTitle></CardHeader>
            <CardContent>
              {revenueData && revenueData.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={revenueData}>
                    <defs>
                      <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }}
                      tickFormatter={(v: string) => { const d = new Date(v); return `${d.getMonth() + 1}/${d.getDate()}`; }} />
                    <YAxis tick={{ fontSize: 11 }}
                      tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`} />
                    <Tooltip
                      formatter={(v: number) => [`$${v.toFixed(2)}`, "Revenue"]}
                      labelFormatter={(l: string) => new Date(l).toLocaleDateString()} />
                    <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#grad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center py-16 text-muted-foreground text-sm">No data for this period</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="funnel">
          <Card>
            <CardHeader><CardTitle>Conversion Funnel</CardTitle></CardHeader>
            <CardContent>
              {funnel ? (
                <div className="space-y-3 max-w-md mx-auto py-6">
                  {funnel.map((stage, i) => {
                    const width = funnel[0]?.count
                      ? Math.max(20, (stage.count / funnel[0].count) * 100)
                      : 100;
                    return (
                      <div key={stage.stage}>
                        <div className="flex justify-between text-sm mb-1">
                          <span>{stage.stage}</span>
                          <span className="font-medium">{stage.count.toLocaleString()}</span>
                        </div>
                        <div className="h-8 bg-muted rounded-lg overflow-hidden">
                          <div
                            className="h-full bg-primary/80 rounded-lg transition-all"
                            style={{ width: `${width}%` }}
                          />
                        </div>
                        {i > 0 && funnel[i - 1]?.count ? (
                          <p className="text-xs text-muted-foreground mt-1">
                            {((stage.count / (funnel[i - 1]?.count ?? 1)) * 100).toFixed(1)}% of previous
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-center py-16 text-muted-foreground text-sm">No data available</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products">
          <Card>
            <CardHeader><CardTitle>Top Products by Revenue</CardTitle></CardHeader>
            <CardContent>
              {dashboard?.topProducts && dashboard.topProducts.length > 0 ? (
                <div className="space-y-3">
                  {dashboard.topProducts.map((p, i) => (
                    <div key={p.productId} className="flex items-center gap-3 text-sm">
                      <span className="text-muted-foreground w-5">{i + 1}.</span>
                      <span className="flex-1 font-medium truncate">{p.productId}</span>
                      <span className="text-muted-foreground">{p._sum.quantity} units</span>
                      <span className="font-semibold">{formatCurrency(Number(p._sum.totalPrice ?? 0))}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-16 text-muted-foreground text-sm">No sales data yet</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

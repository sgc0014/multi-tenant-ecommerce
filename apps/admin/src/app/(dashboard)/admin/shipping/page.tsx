import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { formatCurrency } from "@saas/ui";
import ShippingZoneActions from "@/components/admin/shipping-zone-actions";
import { Globe, Plus, Trash2 } from "lucide-react";

export const metadata: Metadata = { title: "Shipping" };

export default async function ShippingPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const zones = await prisma.shippingZone.findMany({
    where: { tenantId: session.user.tenantId },
    include: {
      rates: { orderBy: { price: "asc" } },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Shipping Zones</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Define regions and rates for shipping your products.
          </p>
        </div>
        <ShippingZoneActions mode="create" />
      </div>

      {zones.length === 0 ? (
        <div className="border rounded-xl p-12 text-center">
          <Globe className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-40" />
          <h2 className="font-semibold mb-1">No shipping zones</h2>
          <p className="text-muted-foreground text-sm mb-4">
            Create shipping zones to define where and how you ship.
          </p>
          <ShippingZoneActions mode="create" />
        </div>
      ) : (
        <div className="space-y-4">
          {zones.map((zone) => (
            <div key={zone.id} className="rounded-xl border bg-card">
              <div className="flex items-center justify-between p-4 border-b">
                <div>
                  <h3 className="font-semibold">{zone.name}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Countries:{" "}
                    {(zone.countries as string[]).join(", ") || "All countries"}
                  </p>
                </div>
                <ShippingZoneActions mode="delete" zoneId={zone.id} zoneName={zone.name} />
              </div>

              {/* Rates */}
              <div className="p-4">
                {zone.rates.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No rates configured for this zone.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {zone.rates.map((rate) => (
                      <div
                        key={rate.id}
                        className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50 text-sm"
                      >
                        <div>
                          <span className="font-medium">{rate.name}</span>
                          {rate.estimatedDays && (
                            <span className="text-muted-foreground ml-2">
                              ({rate.estimatedDays} day{rate.estimatedDays > 1 ? "s" : ""})
                            </span>
                          )}
                          {rate.minWeight || rate.maxWeight ? (
                            <span className="text-xs text-muted-foreground ml-2">
                              {rate.minWeight ?? 0}–{rate.maxWeight ?? "∞"} kg
                            </span>
                          ) : null}
                        </div>
                        <div className="text-right">
                          {rate.isFreeShipping ? (
                            <span className="text-green-600 font-medium">Free</span>
                          ) : (
                            <span className="font-medium">
                              {formatCurrency(Number(rate.price))}
                            </span>
                          )}
                          {rate.freeShippingThreshold && (
                            <p className="text-xs text-muted-foreground">
                              Free over {formatCurrency(Number(rate.freeShippingThreshold))}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Badge, formatDate } from "@saas/ui";
import DomainActions from "@/components/admin/domain-actions";
import { Globe, CheckCircle2, Clock, XCircle, Star } from "lucide-react";

export const metadata: Metadata = { title: "Custom Domains" };

function StatusIcon({ status }: { status: string }) {
  if (status === "VERIFIED") return <CheckCircle2 className="h-4 w-4 text-green-500" />;
  if (status === "FAILED") return <XCircle className="h-4 w-4 text-red-500" />;
  return <Clock className="h-4 w-4 text-yellow-500" />;
}

const statusVariant: Record<string, "success" | "warning" | "destructive"> = {
  VERIFIED: "success",
  PENDING: "warning",
  FAILED: "destructive",
};

export default async function DomainsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const [domains, tenant] = await Promise.all([
    prisma.domain.findMany({
      where: { tenantId: session.user.tenantId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tenant.findUnique({
      where: { id: session.user.tenantId },
      include: { plan: { select: { customDomain: true, displayName: true } } },
    }),
  ]);

  const planAllowsCustomDomain = tenant?.plan?.customDomain ?? false;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Custom Domains</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Point your own domain to your storefront.
          </p>
        </div>
        <DomainActions canAdd={planAllowsCustomDomain} />
      </div>

      {!planAllowsCustomDomain && (
        <div className="rounded-xl border border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20 dark:border-yellow-900 p-4 flex items-start gap-3">
          <Globe className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-medium text-sm text-yellow-800 dark:text-yellow-200">
              Custom domains not included in your plan
            </p>
            <p className="text-xs text-yellow-700 dark:text-yellow-300 mt-0.5">
              You are on the <strong>{tenant?.plan?.displayName}</strong> plan. Upgrade to Business or Enterprise to use custom domains.
            </p>
          </div>
        </div>
      )}

      {/* Default subdomain */}
      <div className="rounded-xl border bg-card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Globe className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium text-sm">{tenant?.slug}.yoursaas.com</p>
            <p className="text-xs text-muted-foreground">Default subdomain</p>
          </div>
        </div>
        <Badge variant="success">Active</Badge>
      </div>

      {domains.length === 0 && planAllowsCustomDomain ? (
        <div className="border rounded-xl p-12 text-center">
          <Globe className="h-10 w-10 mx-auto text-muted-foreground mb-3 opacity-50" />
          <p className="text-muted-foreground mb-4">No custom domains yet.</p>
          <DomainActions canAdd={planAllowsCustomDomain} />
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map((d) => (
            <div key={d.id} className="rounded-xl border bg-background overflow-hidden">
              <div className="px-5 py-4 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{d.domain}</p>
                    {d.isPrimary && (
                      <span className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                        <Star className="h-3 w-3" /> Primary
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Added {formatDate(d.createdAt)}
                    {d.verifiedAt && <> · Verified {formatDate(d.verifiedAt)}</>}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <StatusIcon status={d.status} />
                    <Badge variant={statusVariant[d.status] ?? "default"}>
                      {d.status}
                    </Badge>
                  </div>
                  <DomainActions
                    mode="manage"
                    domainId={d.id}
                    status={d.status}
                    isPrimary={d.isPrimary}
                    canAdd={planAllowsCustomDomain}
                  />
                </div>
              </div>

              {/* DNS instructions for pending domains */}
              {d.status === "PENDING" && d.txtRecord && (
                <div className="border-t bg-muted/50 px-5 py-3">
                  <p className="text-xs font-medium mb-2">DNS Verification</p>
                  <p className="text-xs text-muted-foreground mb-2">
                    Add the following TXT record to your DNS provider, then click Verify:
                  </p>
                  <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                    <div className="bg-background rounded border px-3 py-2">
                      <span className="text-muted-foreground block text-[10px] mb-1">Type</span>
                      TXT
                    </div>
                    <div className="bg-background rounded border px-3 py-2">
                      <span className="text-muted-foreground block text-[10px] mb-1">Host</span>
                      @
                    </div>
                    <div className="bg-background rounded border px-3 py-2 col-span-3 sm:col-span-1 overflow-hidden">
                      <span className="text-muted-foreground block text-[10px] mb-1">Value</span>
                      <span className="truncate block">{d.txtRecord}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

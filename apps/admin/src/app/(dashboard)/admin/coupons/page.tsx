import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { formatDate, formatCurrency, Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import CouponActions from "@/components/admin/coupon-actions";

export const metadata: Metadata = { title: "Coupons" };

export default async function CouponsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const coupons = await prisma.coupon.findMany({
    where: { tenantId: session.user.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Coupons</h1>
        <CouponActions mode="create" />
      </div>

      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Min Order</TableHead>
              <TableHead className="text-right">Used</TableHead>
              <TableHead>Expires</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {coupons.map((coupon) => (
              <TableRow key={coupon.id}>
                <TableCell>
                  <span className="font-mono font-semibold">{coupon.code}</span>
                </TableCell>
                <TableCell className="text-muted-foreground capitalize">
                  {coupon.type.toLowerCase().replace("_", " ")}
                </TableCell>
                <TableCell className="font-medium">
                  {coupon.type === "PERCENTAGE"
                    ? `${coupon.value}%`
                    : coupon.type === "FREE_SHIPPING"
                    ? "Free shipping"
                    : coupon.type === "BUY_X_GET_Y"
                    ? "BXGY"
                    : formatCurrency(Number(coupon.value))}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {coupon.minOrderAmount ? formatCurrency(Number(coupon.minOrderAmount)) : "—"}
                </TableCell>
                <TableCell className="text-right">
                  {coupon.usageCount}
                  {coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""}
                </TableCell>
                <TableCell className="text-muted-foreground text-sm">
                  {coupon.expiresAt ? formatDate(coupon.expiresAt) : "No expiry"}
                </TableCell>
                <TableCell>
                  <Badge variant={coupon.isActive ? "success" : "default"}>
                    {coupon.isActive ? "Active" : "Inactive"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <CouponActions mode="edit" coupon={coupon as any} />
                </TableCell>
              </TableRow>
            ))}
            {coupons.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                  No coupons yet. Create your first discount code.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

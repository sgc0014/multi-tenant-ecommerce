import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import Link from "next/link";
import Image from "next/image";
import { Plus } from "lucide-react";
import { Button, Badge } from "@saas/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import { formatCurrency } from "@saas/ui";
import ProductBulkActions from "@/components/admin/product-bulk-actions";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: { status?: string; search?: string; cursor?: string };
}) {
  const session = await getServerSession(authOptions);
  const tenantId = session?.user.tenantId ?? "";

  const products = await prisma.product.findMany({
    where: {
      tenantId,
      ...(searchParams.status ? { status: searchParams.status as "DRAFT" | "ACTIVE" | "ARCHIVED" } : {}),
      ...(searchParams.search
        ? {
            OR: [
              { name: { contains: searchParams.search, mode: "insensitive" } },
              { sku: { contains: searchParams.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      category: { select: { name: true } },
      _count: { select: { variants: true, orderItems: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const statusColor: Record<string, "success" | "warning" | "default"> = {
    ACTIVE: "success",
    DRAFT: "warning",
    ARCHIVED: "default",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Products</h1>
        <Button asChild>
          <Link href="/admin/products/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {["", "ACTIVE", "DRAFT", "ARCHIVED"].map((s) => (
          <Link
            key={s}
            href={s ? `/admin/products?status=${s}` : "/admin/products"}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${(searchParams.status ?? "") === s ? "bg-primary text-primary-foreground border-primary" : "border-border hover:bg-muted"}`}
          >
            {s || "All"}
          </Link>
        ))}
      </div>

      {/* Bulk Actions */}
      <ProductBulkActions productCount={products.length} />

      {/* Table */}
      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">
                <input type="checkbox" className="rounded" />
              </TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Inventory</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Sales</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  No products found.{" "}
                  <Link href="/admin/products/new" className="underline">
                    Add your first product
                  </Link>
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => {
                const image = product.images[0];
                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <input type="checkbox" className="rounded" value={product.id} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                          {image ? (
                            <Image src={image.url} alt={product.name} width={40} height={40} className="object-cover" />
                          ) : (
                            <div className="h-full w-full bg-muted" />
                          )}
                        </div>
                        <div>
                          <Link href={`/admin/products/${product.id}`} className="font-medium text-sm hover:underline">
                            {product.name}
                          </Link>
                          {product.sku && (
                            <p className="text-xs text-muted-foreground">SKU: {product.sku}</p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusColor[product.status] ?? "default"}>
                        {product.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(Number(product.price))}
                    </TableCell>
                    <TableCell>
                      {product.trackInventory ? (
                        <span className={product.inventoryQty <= 5 ? "text-destructive font-medium" : ""}>
                          {product.inventoryQty}
                        </span>
                      ) : (
                        <span className="text-muted-foreground text-xs">Not tracked</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {product.category?.name ?? "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {product._count.orderItems}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/admin/products/${product.id}`}>Edit</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

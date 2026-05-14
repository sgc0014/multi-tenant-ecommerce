import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { prisma } from "@saas/db";
import ProductGrid from "@/components/storefront/product-grid";
import ProductFilters from "@/components/storefront/product-filters";
import { Skeleton } from "@saas/ui";

export const metadata: Metadata = { title: "All Products" };
export const revalidate = 60;

interface SearchParams {
  category?: string;
  search?: string;
  min?: string;
  max?: string;
  sort?: string;
  inStock?: string;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) return <div>Store not found</div>;

  const categories = await prisma.category.findMany({
    where: { tenantId: tenant.id, isActive: true, parentId: null },
    orderBy: { sortOrder: "asc" },
  });

  return (
    <div className="container py-8">
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="text-2xl font-bold">All Products</h1>
        {searchParams.search && (
          <p className="text-sm text-muted-foreground">
            Search results for &ldquo;{searchParams.search}&rdquo;
          </p>
        )}
      </div>

      <div className="flex gap-8">
        {/* Sidebar Filters */}
        <aside className="hidden md:block w-56 flex-shrink-0">
          <ProductFilters categories={categories} searchParams={searchParams} />
        </aside>

        {/* Product Grid */}
        <div className="flex-1 min-w-0">
          <Suspense
            fallback={
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i}>
                    <Skeleton className="aspect-square rounded-xl mb-3" />
                    <Skeleton className="h-4 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/3" />
                  </div>
                ))}
              </div>
            }
          >
            <ProductGrid tenantId={tenant.id} searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

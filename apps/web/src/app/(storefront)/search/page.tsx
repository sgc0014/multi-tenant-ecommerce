import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { prisma } from "@saas/db";
import ProductGrid from "@/components/storefront/product-grid";
import SearchInput from "@/components/storefront/search-input";
import { Skeleton } from "@saas/ui";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) return <div>Store not found</div>;

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold mb-6">Search</h1>
      <SearchInput initialQuery={searchParams.q ?? ""} />

      {searchParams.q && (
        <div className="mt-8">
          <Suspense
            fallback={
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i}>
                    <Skeleton className="aspect-square rounded-xl mb-3" />
                    <Skeleton className="h-4 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/3" />
                  </div>
                ))}
              </div>
            }
          >
            <ProductGrid
              tenantId={tenant.id}
              searchParams={{ search: searchParams.q }}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}

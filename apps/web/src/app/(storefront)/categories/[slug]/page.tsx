import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@saas/db";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import ProductGrid from "@/components/storefront/product-grid";
import { Skeleton } from "@saas/ui";

interface PageProps { params: { slug: string } }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true } });
  if (!tenant) return {};

  const category = await prisma.category.findFirst({
    where: { tenantId: tenant.id, slug: params.slug, isActive: true },
  });
  return { title: category?.name ?? "Category" };
}

export default async function CategoryPage({ params }: PageProps) {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";
  const tenant = await prisma.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true } });
  if (!tenant) notFound();

  const category = await prisma.category.findFirst({
    where: { tenantId: tenant.id, slug: params.slug, isActive: true },
    include: {
      parent: { select: { name: true, slug: true } },
      children: { where: { isActive: true } },
    },
  });
  if (!category) notFound();

  return (
    <div className="container py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-4 w-4" />
        {category.parent && (
          <>
            <Link href={`/categories/${category.parent.slug}`} className="hover:text-foreground">
              {category.parent.name}
            </Link>
            <ChevronRight className="h-4 w-4" />
          </>
        )}
        <span className="text-foreground">{category.name}</span>
      </nav>

      <h1 className="text-2xl font-bold mb-2">{category.name}</h1>
      {category.description && (
        <p className="text-muted-foreground mb-6 max-w-2xl">{category.description}</p>
      )}

      {/* Subcategories */}
      {category.children.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-8">
          {category.children.map((child) => (
            <Link
              key={child.id}
              href={`/categories/${child.slug}`}
              className="px-4 py-2 rounded-full border text-sm hover:bg-muted font-medium"
            >
              {child.name}
            </Link>
          ))}
        </div>
      )}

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
        <ProductGrid tenantId={tenant.id} searchParams={{ category: params.slug }} />
      </Suspense>
    </div>
  );
}

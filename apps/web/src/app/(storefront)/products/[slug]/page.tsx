import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@saas/db";
import ProductDetail from "@/components/storefront/product-detail";

export const revalidate = 60;

interface PageProps {
  params: { slug: string };
}

async function getProduct(tenantId: string, slug: string) {
  return prisma.product.findFirst({
    where: { tenantId, slug, status: "ACTIVE" },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { sortOrder: "asc" } },
      attributes: { orderBy: { sortOrder: "asc" } },
      category: { select: { id: true, name: true, slug: true } },
      tags: true,
      reviews: {
        where: { status: "APPROVED" },
        include: { customer: { select: { firstName: true, lastName: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: { select: { reviews: true } },
    },
  });
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) return {};

  const product = await getProduct(tenant.id, params.slug);
  if (!product) return {};

  const image = product.images[0];

  return {
    title: product.metaTitle ?? product.name,
    description: product.metaDescription ?? product.shortDescription ?? undefined,
    openGraph: {
      title: product.name,
      description: product.shortDescription ?? undefined,
      images: image ? [{ url: image.url, alt: image.altText ?? product.name }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const heads = headers();
  const tenantSlug = heads.get("x-tenant-slug") ?? "";
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true, store: { select: { currency: true } } },
  });
  if (!tenant) notFound();

  const product = await getProduct(tenant.id, params.slug);
  if (!product) notFound();

  // Related products
  const related = await prisma.product.findMany({
    where: {
      tenantId: tenant.id,
      status: "ACTIVE",
      categoryId: product.categoryId ?? undefined,
      id: { not: product.id },
    },
    include: { images: { where: { isPrimary: true }, take: 1 } },
    take: 4,
  });

  return (
    <ProductDetail
      product={product}
      relatedProducts={related}
      currency={tenant.store?.currency ?? "USD"}
    />
  );
}

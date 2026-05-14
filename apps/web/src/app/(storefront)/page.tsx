import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import Image from "next/image";
import { prisma } from "@saas/db";
import { formatCurrency } from "@saas/ui";
import { Button } from "@saas/ui";
import { ArrowRight } from "lucide-react";

export const revalidate = 60;

async function getTenantId() {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  if (tenantId && tenantId !== "__pending__") return tenantId;

  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  return tenant?.id ?? null;
}

export async function generateMetadata(): Promise<Metadata> {
  const tenantId = await getTenantId();
  if (!tenantId) return { title: "Store" };

  const store = await prisma.store.findUnique({ where: { tenantId } });
  return {
    title: store?.metaTitle ?? store?.name ?? "Store",
    description: store?.metaDescription ?? store?.description ?? undefined,
  };
}

export default async function HomePage() {
  const tenantId = await getTenantId();
  if (!tenantId) return <div>Store not found</div>;

  const [theme, categories, featuredProducts] = await Promise.all([
    prisma.storeTheme.findUnique({ where: { tenantId } }),
    prisma.category.findMany({
      where: { tenantId, isActive: true, parentId: null },
      orderBy: { sortOrder: "asc" },
      take: 6,
      include: { _count: { select: { products: true } } },
    }),
    prisma.product.findMany({
      where: { tenantId, status: "ACTIVE", isFeatured: true },
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        variants: { where: { isDefault: true }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
  ]);

  return (
    <div className="min-h-screen">
      {/* Hero */}
      {theme?.heroBannerTitle && (
        <section
          className="relative flex min-h-[60vh] items-center"
          style={{ backgroundColor: theme.primaryColor ?? "#000" }}
        >
          {theme.heroBannerImage && (
            <Image
              src={theme.heroBannerImage}
              alt="Hero"
              fill
              className="object-cover opacity-60"
              priority
            />
          )}
          <div className="relative container text-white py-20">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight max-w-2xl">
              {theme.heroBannerTitle}
            </h1>
            {theme.heroBannerSubtitle && (
              <p className="mt-4 text-lg text-white/80 max-w-lg">{theme.heroBannerSubtitle}</p>
            )}
            {theme.heroBannerCta && theme.heroBannerCtaUrl && (
              <Button
                asChild
                size="lg"
                className="mt-8 bg-white text-black hover:bg-white/90"
              >
                <Link href={theme.heroBannerCtaUrl}>
                  {theme.heroBannerCta}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            )}
          </div>
        </section>
      )}

      {/* Categories */}
      {categories.length > 0 && (
        <section className="container py-16">
          <h2 className="text-2xl font-bold mb-8">Shop by Category</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group flex flex-col items-center gap-2 text-center"
              >
                <div className="relative h-24 w-full rounded-xl overflow-hidden bg-muted group-hover:opacity-90 transition-opacity">
                  {cat.image ? (
                    <Image src={cat.image} alt={cat.name} fill className="object-cover" />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-muted to-muted/50" />
                  )}
                </div>
                <span className="text-sm font-medium">{cat.name}</span>
                <span className="text-xs text-muted-foreground">
                  {cat._count.products} products
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      {featuredProducts.length > 0 && (
        <section className="container py-16">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold">Featured Products</h2>
            <Link
              href="/products"
              className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => {
              const image = product.images[0];
              const variant = product.variants[0];
              const price = variant ? Number(variant.price) : Number(product.price);
              const comparePrice = variant?.compareAtPrice
                ? Number(variant.compareAtPrice)
                : product.compareAtPrice
                ? Number(product.compareAtPrice)
                : null;

              return (
                <Link key={product.id} href={`/products/${product.slug}`} className="group">
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-muted mb-3">
                    {image ? (
                      <Image
                        src={image.url}
                        alt={image.altText ?? product.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full bg-muted" />
                    )}
                    {comparePrice && comparePrice > price && (
                      <span className="absolute top-2 left-2 bg-destructive text-destructive-foreground text-xs font-semibold px-2 py-1 rounded-full">
                        Sale
                      </span>
                    )}
                  </div>
                  <h3 className="font-medium text-sm line-clamp-2 mb-1">{product.name}</h3>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{formatCurrency(price)}</span>
                    {comparePrice && comparePrice > price && (
                      <span className="text-muted-foreground line-through text-xs">
                        {formatCurrency(comparePrice)}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* CTA Banner */}
      <section className="bg-muted/50 py-16">
        <div className="container text-center">
          <h2 className="text-3xl font-bold mb-4">Free Shipping on Orders Over $50</h2>
          <p className="text-muted-foreground mb-6">
            Shop our full collection and enjoy free standard shipping
          </p>
          <Button asChild size="lg">
            <Link href="/products">Shop Now</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

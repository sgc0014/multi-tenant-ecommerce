import Link from "next/link";
import Image from "next/image";
import { prisma } from "@saas/db";
import { formatCurrency } from "@saas/ui";
import { Prisma } from "@saas/db";

interface SearchParams {
  category?: string;
  search?: string;
  min?: string;
  max?: string;
  sort?: string;
  inStock?: string;
}

export default async function ProductGrid({
  tenantId,
  searchParams,
}: {
  tenantId: string;
  searchParams: SearchParams;
}) {
  const where: Prisma.ProductWhereInput = {
    tenantId,
    status: "ACTIVE",
    ...(searchParams.category ? { category: { slug: searchParams.category } } : {}),
    ...(searchParams.inStock === "1" ? { inventoryQty: { gt: 0 } } : {}),
    ...(searchParams.search
      ? {
          OR: [
            { name: { contains: searchParams.search, mode: "insensitive" } },
            { description: { contains: searchParams.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(searchParams.min || searchParams.max
      ? {
          price: {
            ...(searchParams.min ? { gte: Number(searchParams.min) } : {}),
            ...(searchParams.max ? { lte: Number(searchParams.max) } : {}),
          },
        }
      : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    searchParams.sort === "price_asc"
      ? { price: "asc" }
      : searchParams.sort === "price_desc"
      ? { price: "desc" }
      : searchParams.sort === "name"
      ? { name: "asc" }
      : { createdAt: "desc" };

  const products = await prisma.product.findMany({
    where,
    orderBy,
    take: 48,
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      variants: { where: { isDefault: true }, take: 1 },
      _count: { select: { reviews: true } },
    },
  });

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-muted-foreground">No products found.</p>
        <Link href="/products" className="mt-4 text-sm underline">
          Clear filters
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="text-sm text-muted-foreground mb-4">{products.length} products</p>
      <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {products.map((product) => {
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
                    sizes="(max-width: 768px) 50vw, 33vw"
                  />
                ) : (
                  <div className="h-full w-full bg-gradient-to-br from-muted to-muted-foreground/10" />
                )}
                {comparePrice && comparePrice > price && (
                  <span className="absolute top-2 left-2 bg-destructive text-destructive-foreground text-xs font-bold px-2 py-1 rounded-full">
                    {Math.round(((comparePrice - price) / comparePrice) * 100)}% OFF
                  </span>
                )}
              </div>
              <div>
                <h3 className="font-medium text-sm line-clamp-2 mb-1 group-hover:underline">
                  {product.name}
                </h3>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{formatCurrency(price)}</span>
                  {comparePrice && comparePrice > price && (
                    <span className="text-muted-foreground line-through text-xs">
                      {formatCurrency(comparePrice)}
                    </span>
                  )}
                </div>
                {product._count.reviews > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {product._count.reviews} review{product._count.reviews !== 1 ? "s" : ""}
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

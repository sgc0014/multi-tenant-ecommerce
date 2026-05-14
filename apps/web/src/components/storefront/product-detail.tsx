"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star, ChevronRight, ShoppingCart, Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@saas/ui";
import { Badge } from "@saas/ui";
import { Separator } from "@saas/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@saas/ui";
import { formatCurrency } from "@saas/ui";
import { useCart } from "@/providers/cart-provider";

interface ProductAttribute { name: string; values: string[] }
interface ProductVariant {
  id: string;
  title: string;
  options: Record<string, string>;
  price: { toNumber: () => number } | number;
  compareAtPrice?: ({ toNumber: () => number } | number) | null;
  inventoryQty: number;
  image?: string | null;
  isDefault: boolean;
}
interface ProductImage { url: string; altText?: string | null; isPrimary: boolean }
interface Review {
  id: string;
  rating: number;
  title?: string | null;
  body?: string | null;
  createdAt: Date;
  isVerified: boolean;
  customer?: { firstName?: string | null; lastName?: string | null } | null;
}
interface RelatedProduct {
  id: string; name: string; slug: string; price: { toNumber: () => number } | number;
  images: Array<{ url: string; altText?: string | null }>;
}
interface Product {
  id: string; name: string; slug: string; description?: string | null;
  shortDescription?: string | null; price: { toNumber: () => number } | number;
  compareAtPrice?: ({ toNumber: () => number } | number) | null;
  images: ProductImage[]; variants: ProductVariant[];
  attributes: ProductAttribute[]; tags: Array<{ tag: string }>;
  reviews: Review[]; _count: { reviews: number };
  category?: { name: string; slug: string } | null;
  trackInventory: boolean; inventoryQty: number; allowBackorder: boolean;
}

function toNum(v: { toNumber: () => number } | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") return v;
  return v.toNumber();
}

export default function ProductDetail({
  product, relatedProducts, currency,
}: {
  product: Product; relatedProducts: RelatedProduct[]; currency: string;
}) {
  const { addItem, openCart } = useCart();
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    product.variants.find((v) => v.isDefault) ?? product.variants[0] ?? null
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(
    selectedVariant ? (selectedVariant.options as Record<string, string>) : {}
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const price = toNum(selectedVariant ? selectedVariant.price : product.price) ?? 0;
  const comparePrice = toNum(
    selectedVariant ? selectedVariant.compareAtPrice : product.compareAtPrice
  );
  const activeImage = selectedVariant?.image
    ? { url: selectedVariant.image, altText: product.name }
    : product.images[activeImageIndex];

  function selectOption(attrName: string, value: string) {
    const newOptions = { ...selectedOptions, [attrName]: value };
    setSelectedOptions(newOptions);

    // Find matching variant
    const match = product.variants.find((v) => {
      const opts = v.options as Record<string, string>;
      return Object.entries(newOptions).every(([k, val]) => opts[k] === val);
    });
    if (match) setSelectedVariant(match);
  }

  const inStock = selectedVariant
    ? selectedVariant.inventoryQty > 0 || !product.trackInventory || product.allowBackorder
    : product.inventoryQty > 0 || !product.trackInventory || product.allowBackorder;

  function handleAddToCart() {
    addItem({
      productId: product.id,
      variantId: selectedVariant?.id,
      name: product.name,
      variantTitle: selectedVariant?.title,
      price,
      quantity,
      image: activeImage?.url,
      slug: product.slug,
    });
    toast.success(`${product.name} added to cart`);
  }

  const avgRating =
    product.reviews.length > 0
      ? product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length
      : 0;

  return (
    <div className="container py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-6">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-4 w-4" />
        <Link href="/products" className="hover:text-foreground">Products</Link>
        {product.category && (
          <>
            <ChevronRight className="h-4 w-4" />
            <Link href={`/categories/${product.category.slug}`} className="hover:text-foreground">
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-4 w-4" />
        <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-16">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-muted">
            {activeImage ? (
              <Image
                src={activeImage.url}
                alt={activeImage.altText ?? product.name}
                fill
                className="object-cover"
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="h-full w-full bg-muted" />
            )}
            {comparePrice && comparePrice > price && (
              <Badge variant="destructive" className="absolute top-3 left-3">
                {Math.round(((comparePrice - price) / comparePrice) * 100)}% OFF
              </Badge>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={img.url}
                  onClick={() => setActiveImageIndex(idx)}
                  className={`relative h-16 w-16 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-colors ${idx === activeImageIndex ? "border-primary" : "border-transparent"}`}
                >
                  <Image src={img.url} alt={img.altText ?? ""} fill className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div>
          {product.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {product.tags.map((t) => (
                <Badge key={t.tag} variant="secondary" className="text-xs">
                  {t.tag}
                </Badge>
              ))}
            </div>
          )}

          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-2">{product.name}</h1>

          {/* Rating */}
          {product._count.reviews > 0 && (
            <div className="flex items-center gap-2 mb-4">
              <div className="flex">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${star <= Math.round(avgRating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {avgRating.toFixed(1)} ({product._count.reviews} reviews)
              </span>
            </div>
          )}

          {/* Price */}
          <div className="flex items-baseline gap-3 mb-6">
            <span className="text-3xl font-bold">{formatCurrency(price, currency)}</span>
            {comparePrice && comparePrice > price && (
              <span className="text-lg text-muted-foreground line-through">
                {formatCurrency(comparePrice, currency)}
              </span>
            )}
          </div>

          {product.shortDescription && (
            <p className="text-muted-foreground mb-6">{product.shortDescription}</p>
          )}

          {/* Variant selectors */}
          {product.attributes.map((attr) => (
            <div key={attr.name} className="mb-4">
              <p className="text-sm font-medium mb-2">
                {attr.name}:{" "}
                <span className="text-muted-foreground font-normal">
                  {selectedOptions[attr.name]}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {attr.values.map((val) => (
                  <button
                    key={val}
                    onClick={() => selectOption(attr.name, val)}
                    className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors ${selectedOptions[attr.name] === val ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground"}`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* Quantity */}
          <div className="flex items-center gap-3 mb-6">
            <span className="text-sm font-medium">Qty:</span>
            <div className="flex items-center border rounded-lg">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="px-3 py-2 hover:bg-muted"
              >
                −
              </button>
              <span className="px-4 py-2 text-sm font-medium">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="px-3 py-2 hover:bg-muted"
              >
                +
              </button>
            </div>
          </div>

          {/* Add to cart */}
          <div className="flex gap-3">
            <Button
              size="lg"
              className="flex-1"
              onClick={handleAddToCart}
              disabled={!inStock}
            >
              <ShoppingCart className="mr-2 h-5 w-5" />
              {inStock ? "Add to Cart" : "Out of Stock"}
            </Button>
            <Button size="lg" variant="outline">
              <Heart className="h-5 w-5" />
            </Button>
          </div>

          {!inStock && !product.allowBackorder && (
            <p className="text-sm text-destructive mt-2">
              This item is currently out of stock.
            </p>
          )}
        </div>
      </div>

      {/* Tabs: Description + Reviews */}
      <div className="mt-12">
        <Tabs defaultValue="description">
          <TabsList>
            <TabsTrigger value="description">Description</TabsTrigger>
            <TabsTrigger value="reviews">
              Reviews ({product._count.reviews})
            </TabsTrigger>
          </TabsList>
          <TabsContent value="description" className="mt-4 prose max-w-none">
            {product.description ? (
              <div
                className="text-sm text-muted-foreground leading-relaxed"
                dangerouslySetInnerHTML={{ __html: product.description }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">No description available.</p>
            )}
          </TabsContent>
          <TabsContent value="reviews" className="mt-4">
            {product.reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reviews yet. Be the first!</p>
            ) : (
              <div className="space-y-6">
                {product.reviews.map((review) => (
                  <div key={review.id} className="border-b pb-6">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="flex">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`h-4 w-4 ${star <= review.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`}
                            />
                          ))}
                        </div>
                        <span className="text-sm font-medium">
                          {review.customer?.firstName ?? "Anonymous"}
                          {review.isVerified && (
                            <Badge variant="success" className="ml-2 text-xs">
                              Verified
                            </Badge>
                          )}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {review.title && <p className="font-medium text-sm mb-1">{review.title}</p>}
                    {review.body && <p className="text-sm text-muted-foreground">{review.body}</p>}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <div className="mt-16">
          <h2 className="text-xl font-bold mb-6">You Might Also Like</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {relatedProducts.map((p) => {
              const img = p.images[0];
              const relPrice = toNum(p.price) ?? 0;
              return (
                <Link key={p.id} href={`/products/${p.slug}`} className="group">
                  <div className="relative aspect-square rounded-xl overflow-hidden bg-muted mb-3">
                    {img ? (
                      <Image
                        src={img.url}
                        alt={img.altText ?? p.name}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full bg-muted" />
                    )}
                  </div>
                  <p className="text-sm font-medium line-clamp-2">{p.name}</p>
                  <p className="text-sm font-semibold mt-1">{formatCurrency(relPrice, currency)}</p>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

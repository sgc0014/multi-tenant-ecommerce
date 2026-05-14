"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Label } from "@saas/ui";
import { Input } from "@saas/ui";
import { Button } from "@saas/ui";
import { Separator } from "@saas/ui";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface SearchParams {
  category?: string;
  min?: string;
  max?: string;
  sort?: string;
  inStock?: string;
}

export default function ProductFilters({
  categories,
  searchParams,
}: {
  categories: Category[];
  searchParams: SearchParams;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentParams = useSearchParams();

  const updateParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(currentParams.toString());
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      router.push(`${pathname}?${params.toString()}`);
    },
    [currentParams, pathname, router]
  );

  const clearFilters = () => router.push(pathname);

  const hasFilters = searchParams.category || searchParams.min || searchParams.max || searchParams.inStock;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filters</h3>
        {hasFilters && (
          <button onClick={clearFilters} className="text-xs text-muted-foreground hover:underline">
            Clear all
          </button>
        )}
      </div>

      {/* Categories */}
      {categories.length > 0 && (
        <div>
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">
            Category
          </Label>
          <div className="mt-2 space-y-1">
            <button
              onClick={() => updateParam("category", null)}
              className={`block text-sm py-1 w-full text-left hover:text-foreground ${!searchParams.category ? "font-medium text-foreground" : "text-muted-foreground"}`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => updateParam("category", cat.slug)}
                className={`block text-sm py-1 w-full text-left hover:text-foreground ${searchParams.category === cat.slug ? "font-medium text-foreground" : "text-muted-foreground"}`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <Separator />

      {/* Price Range */}
      <div>
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
          Price Range
        </Label>
        <div className="mt-2 flex gap-2 items-center">
          <Input
            type="number"
            placeholder="Min"
            className="h-8 text-sm"
            defaultValue={searchParams.min ?? ""}
            onBlur={(e) => updateParam("min", e.target.value || null)}
          />
          <span className="text-muted-foreground text-sm">—</span>
          <Input
            type="number"
            placeholder="Max"
            className="h-8 text-sm"
            defaultValue={searchParams.max ?? ""}
            onBlur={(e) => updateParam("max", e.target.value || null)}
          />
        </div>
      </div>

      <Separator />

      {/* In Stock */}
      <div>
        <label className="flex items-center gap-2 cursor-pointer text-sm">
          <input
            type="checkbox"
            checked={searchParams.inStock === "1"}
            onChange={(e) => updateParam("inStock", e.target.checked ? "1" : null)}
            className="rounded"
          />
          In stock only
        </label>
      </div>

      <Separator />

      {/* Sort */}
      <div>
        <Label className="text-xs uppercase tracking-wider text-muted-foreground">Sort By</Label>
        <div className="mt-2 space-y-1">
          {[
            { label: "Newest", value: "" },
            { label: "Price: Low to High", value: "price_asc" },
            { label: "Price: High to Low", value: "price_desc" },
            { label: "Name A–Z", value: "name" },
          ].map((opt) => (
            <button
              key={opt.value}
              onClick={() => updateParam("sort", opt.value || null)}
              className={`block text-sm py-1 w-full text-left hover:text-foreground ${(searchParams.sort ?? "") === opt.value ? "font-medium text-foreground" : "text-muted-foreground"}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

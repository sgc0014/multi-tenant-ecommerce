"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button, Input, Label, Textarea, Select, SelectContent,
  SelectItem, SelectTrigger, SelectValue, Card, CardContent,
  CardHeader, CardTitle, Switch, Separator, Badge,
} from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Trash2, ImagePlus, GripVertical } from "lucide-react";

const productFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  slug: z.string().min(1).max(200).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only"),
  description: z.string().optional(),
  price: z.number().min(0, "Price must be non-negative"),
  compareAtPrice: z.number().min(0).optional().nullable(),
  costPrice: z.number().min(0).optional().nullable(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  trackInventory: z.boolean().default(true),
  inventoryQty: z.number().int().min(0).default(0),
  weight: z.number().min(0).optional().nullable(),
  isFeatured: z.boolean().default(false),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
  categoryId: z.string().cuid().optional().nullable(),
  images: z.array(
    z.object({
      url: z.string().url(),
      altText: z.string().optional(),
      isPrimary: z.boolean().default(false),
      sortOrder: z.number().int().min(0).default(0),
    })
  ).default([]),
  variants: z.array(
    z.object({
      title: z.string().min(1),
      sku: z.string().optional(),
      price: z.number().min(0.01),
      inventoryQty: z.number().int().min(0).default(0),
      options: z.record(z.string()).default({}),
    })
  ).default([]),
  tags: z.array(z.string()).default([]),
});

type ProductFormValues = z.infer<typeof productFormSchema>;

interface Category { id: string; name: string }

interface Props {
  product?: Partial<ProductFormValues> & { id?: string; tags?: { tag: string }[] };
  categories: Category[];
}

export default function ProductForm({ product, categories }: Props) {
  const router = useRouter();
  const isEditing = !!product?.id;
  const [tagInput, setTagInput] = useState("");
  const [imageUrlInput, setImageUrlInput] = useState("");

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: product?.name ?? "",
      slug: product?.slug ?? "",
      description: product?.description ?? "",
      price: product?.price ?? 0,
      compareAtPrice: product?.compareAtPrice ?? null,
      costPrice: product?.costPrice ?? null,
      sku: product?.sku ?? "",
      barcode: product?.barcode ?? "",
      trackInventory: product?.trackInventory ?? true,
      inventoryQty: product?.inventoryQty ?? 0,
      weight: product?.weight ?? null,
      isFeatured: product?.isFeatured ?? false,
      status: product?.status ?? "DRAFT",
      categoryId: product?.categoryId ?? null,
      images: (product?.images ?? []).map((img: any) => ({
        url: img.url ?? "",
        altText: img.altText ?? img.alt ?? "",
        isPrimary: img.isPrimary ?? false,
        sortOrder: img.sortOrder ?? 0,
      })),
      variants: (product?.variants ?? []).map((v: any) => ({
        title: v.title ?? "",
        sku: v.sku ?? "",
        price: Number(v.price) ?? 0,
        inventoryQty: v.inventoryQty ?? 0,
        options: v.options ?? v.attributes ?? {},
      })),
      tags:
        Array.isArray(product?.tags)
          ? (product.tags as any[]).map((t) => (typeof t === "string" ? t : t.tag))
          : [],
    },
  });

  const { fields: imageFields, append: appendImage, remove: removeImage } = useFieldArray({
    control,
    name: "images",
  });

  const { fields: variantFields, append: appendVariant, remove: removeVariant } = useFieldArray({
    control,
    name: "variants",
  });

  const tags = watch("tags");

  const createMutation = trpc.products.create.useMutation({
    onSuccess: (p) => {
      toast.success("Product created");
      router.push(`/admin/products/${p.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.products.update.useMutation({
    onSuccess: () => {
      toast.success("Product updated");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: ProductFormValues) => {
    const payload = {
      ...values,
      price: values.price,
      compareAtPrice: values.compareAtPrice ?? undefined,
      costPrice: values.costPrice ?? undefined,
      weight: values.weight ?? undefined,
      categoryId: values.categoryId ?? undefined,
    };

    if (isEditing && product?.id) {
      updateMutation.mutate({ id: product.id, data: payload as any });
    } else {
      createMutation.mutate(payload as any);
    }
  };

  const addTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (t && !tags.includes(t)) {
      setValue("tags", [...tags, t]);
      setTagInput("");
    }
  };

  const removeTag = (tag: string) => {
    setValue("tags", tags.filter((t) => t !== tag));
  };

  const addImage = () => {
    const url = imageUrlInput.trim();
    if (url) {
      appendImage({ url, altText: "", isPrimary: imageFields.length === 0, sortOrder: imageFields.length });
      setImageUrlInput("");
    }
  };

  const nameValue = watch("name");

  // Auto-generate slug from name
  const handleNameBlur = () => {
    const currentSlug = watch("slug");
    if (!currentSlug && nameValue) {
      setValue(
        "slug",
        nameValue
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, "")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-")
          .slice(0, 200)
      );
    }
  };

  const isPending = isSubmitting || createMutation.isPending || updateMutation.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Product Name *</Label>
              <Input
                id="name"
                {...register("name")}
                onBlur={handleNameBlur}
                placeholder="e.g. Premium Cotton T-Shirt"
              />
              {errors.name && <p className="text-destructive text-xs">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slug">URL Slug *</Label>
              <Input
                id="slug"
                {...register("slug")}
                placeholder="e.g. premium-cotton-t-shirt"
              />
              {errors.slug && <p className="text-destructive text-xs">{errors.slug.message}</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              {...register("description")}
              rows={4}
              placeholder="Describe your product..."
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={watch("categoryId") ?? "none"}
                onValueChange={(v) => setValue("categoryId", v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No category</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={watch("status")}
                onValueChange={(v) => setValue("status", v as "DRAFT" | "ACTIVE" | "ARCHIVED")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="isFeatured"
              checked={watch("isFeatured")}
              onCheckedChange={(v) => setValue("isFeatured", v)}
            />
            <Label htmlFor="isFeatured">Featured product</Label>
          </div>
        </CardContent>
      </Card>

      {/* Pricing */}
      <Card>
        <CardHeader>
          <CardTitle>Pricing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="price">Price *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                {...register("price", { valueAsNumber: true })}
              />
              {errors.price && <p className="text-destructive text-xs">{errors.price.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="compareAtPrice">Compare at Price</Label>
              <Input
                id="compareAtPrice"
                type="number"
                step="0.01"
                min="0"
                {...register("compareAtPrice", { valueAsNumber: true, setValueAs: (v) => v === "" ? null : Number(v) })}
                placeholder="Original price"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="costPrice">Cost Price</Label>
              <Input
                id="costPrice"
                type="number"
                step="0.01"
                min="0"
                {...register("costPrice", { valueAsNumber: true, setValueAs: (v) => v === "" ? null : Number(v) })}
                placeholder="Your cost"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Inventory */}
      <Card>
        <CardHeader>
          <CardTitle>Inventory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Switch
              id="trackInventory"
              checked={watch("trackInventory")}
              onCheckedChange={(v) => setValue("trackInventory", v)}
            />
            <Label htmlFor="trackInventory">Track inventory</Label>
          </div>

          {watch("trackInventory") && (
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="inventoryQty">Quantity</Label>
                <Input
                  id="inventoryQty"
                  type="number"
                  min="0"
                  step="1"
                  {...register("inventoryQty", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sku">SKU</Label>
                <Input id="sku" {...register("sku")} placeholder="Stock keeping unit" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="barcode">Barcode</Label>
                <Input id="barcode" {...register("barcode")} placeholder="ISBN, UPC, GTIN..." />
              </div>
            </div>
          )}

          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="weight">Weight (kg)</Label>
            <Input
              id="weight"
              type="number"
              step="0.01"
              min="0"
              {...register("weight", { valueAsNumber: true, setValueAs: (v) => v === "" ? null : Number(v) })}
              placeholder="0.00"
            />
          </div>
        </CardContent>
      </Card>

      {/* Images */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImagePlus className="h-5 w-5" /> Images
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="Paste image URL (or use upload)"
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addImage())}
            />
            <Button type="button" variant="outline" onClick={addImage}>Add</Button>
          </div>

          {imageFields.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {imageFields.map((field, idx) => (
                <div key={field.id} className="relative group">
                  <img
                    src={watch(`images.${idx}.url`)}
                    alt={watch(`images.${idx}.alt`) ?? ""}
                    className="w-full aspect-square object-cover rounded-lg border"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100'%3E%3Crect fill='%23f0f0f0' width='100' height='100'/%3E%3C/svg%3E";
                    }}
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        // Set as primary
                        imageFields.forEach((_, i) => setValue(`images.${i}.isPrimary`, i === idx));
                      }}
                    >
                      {watch(`images.${idx}.isPrimary`) ? "Primary" : "Set Primary"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => removeImage(idx)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                  {watch(`images.${idx}.isPrimary`) && (
                    <Badge className="absolute top-2 left-2 text-xs" variant="default">Primary</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Variants */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Variants</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              appendVariant({ title: "", sku: "", price: watch("price") || 0.01, inventoryQty: 0, options: {} })
            }
          >
            <Plus className="h-4 w-4 mr-1" /> Add Variant
          </Button>
        </CardHeader>
        <CardContent>
          {variantFields.length === 0 ? (
            <p className="text-muted-foreground text-sm text-center py-4">
              No variants. Add variants for different options (size, color, etc.)
            </p>
          ) : (
            <div className="space-y-3">
              {variantFields.map((field, idx) => (
                <div key={field.id} className="flex items-start gap-3 p-3 border rounded-lg">
                  <GripVertical className="h-5 w-5 text-muted-foreground mt-2 flex-shrink-0" />
                  <div className="flex-1 grid grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Title *</Label>
                      <Input
                        {...register(`variants.${idx}.title`)}
                        placeholder="e.g. Small / Red"
                        className="h-8"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Price *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        {...register(`variants.${idx}.price`, { valueAsNumber: true })}
                        className="h-8"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number"
                        min="0"
                        {...register(`variants.${idx}.inventoryQty`, { valueAsNumber: true })}
                        className="h-8"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">SKU</Label>
                      <Input
                        {...register(`variants.${idx}.sku`)}
                        placeholder="Optional"
                        className="h-8"
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive mt-1"
                    onClick={() => removeVariant(idx)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tags */}
      <Card>
        <CardHeader>
          <CardTitle>Tags</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder="Add a tag..."
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
            />
            <Button type="button" variant="outline" onClick={addTag}>Add</Button>
          </div>
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="secondary"
                  className="cursor-pointer hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => removeTag(tag)}
                >
                  {tag} ×
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Separator />

      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => {
              setValue("status", "DRAFT");
              handleSubmit(onSubmit)();
            }}
          >
            Save as Draft
          </Button>
          <Button type="submit" disabled={isPending} loading={isPending}>
            {isEditing ? "Update Product" : "Create Product"}
          </Button>
        </div>
      </div>
    </form>
  );
}

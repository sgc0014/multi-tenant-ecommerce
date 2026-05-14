import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import ProductForm from "@/components/admin/product-form";

interface Props { params: { id: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await prisma.product.findUnique({
    where: { id: params.id },
    select: { name: true },
  });
  return { title: product?.name ?? "Edit Product" };
}

export default async function EditProductPage({ params }: Props) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const [product, categories] = await Promise.all([
    prisma.product.findFirst({
      where: { id: params.id, tenantId: session.user.tenantId },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: { sortOrder: "asc" } },
        attributes: { orderBy: { sortOrder: "asc" } },
        tags: true,
        category: true,
      },
    }),
    prisma.category.findMany({
      where: { tenantId: session.user.tenantId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!product) notFound();

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Edit Product</h1>
        <p className="text-muted-foreground text-sm mt-1">{product.name}</p>
      </div>
      <ProductForm product={product as any} categories={categories} />
    </div>
  );
}

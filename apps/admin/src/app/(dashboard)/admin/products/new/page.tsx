import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import ProductForm from "@/components/admin/product-form";

export const metadata: Metadata = { title: "New Product" };

export default async function NewProductPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const categories = await prisma.category.findMany({
    where: { tenantId: session.user.tenantId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">New Product</h1>
        <p className="text-muted-foreground text-sm mt-1">Add a new product to your store</p>
      </div>
      <ProductForm categories={categories} />
    </div>
  );
}

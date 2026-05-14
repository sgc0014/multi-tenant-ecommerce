import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { headers } from "next/headers";
import { z } from "zod";

const addressSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  address1: z.string().min(1),
  address2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().optional(),
  postalCode: z.string().min(1),
  country: z.string().length(2),
  phone: z.string().optional(),
  isDefault: z.boolean().default(false),
});

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const customer = await prisma.customer.findFirst({
    where: { email: session.user.email, tenantId },
    include: { addresses: { orderBy: { isDefault: "desc" } } },
  });

  return NextResponse.json({ addresses: customer?.addresses ?? [] });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const body = await req.json();
  const parsed = addressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid data" }, { status: 400 });
  }

  const customer = await prisma.customer.findFirst({
    where: { email: session.user.email, tenantId },
  });
  if (!customer) {
    return NextResponse.json({ error: "Customer not found" }, { status: 404 });
  }

  const { isDefault, ...addrData } = parsed.data;

  if (isDefault) {
    await prisma.customerAddress.updateMany({
      where: { customerId: customer.id },
      data: { isDefault: false },
    });
  }

  const address = await prisma.customerAddress.create({
    data: { ...addrData, isDefault, customerId: customer.id },
  });

  return NextResponse.json(address, { status: 201 });
}

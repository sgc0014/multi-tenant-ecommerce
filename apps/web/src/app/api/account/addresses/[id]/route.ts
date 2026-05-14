import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { headers } from "next/headers";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const address = await prisma.customerAddress.findFirst({
    where: {
      id: params.id,
      customer: { email: session.user.email, tenantId },
    },
  });

  if (!address) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.customerAddress.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? session.user.tenantId;

  const address = await prisma.customerAddress.findFirst({
    where: {
      id: params.id,
      customer: { email: session.user.email, tenantId },
    },
  });

  if (!address) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();

  if (body.isDefault) {
    await prisma.customerAddress.updateMany({
      where: { customerId: address.customerId },
      data: { isDefault: false },
    });
  }

  const updated = await prisma.customerAddress.update({
    where: { id: params.id },
    data: body,
  });

  return NextResponse.json(updated);
}

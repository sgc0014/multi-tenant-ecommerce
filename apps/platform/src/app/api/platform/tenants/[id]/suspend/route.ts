import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@saas/db";

// SECURITY: In production, verify platform admin JWT here

export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const tenant = await prisma.tenant.findUnique({ where: { id: params.id } });
  if (!tenant) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.$transaction([
    prisma.tenant.update({
      where: { id: params.id },
      data: { status: "SUSPENDED" },
    }),
    prisma.auditLog.create({
      data: {
        action: "SUSPEND",
        entityType: "Tenant",
        entityId: params.id,
        tenantId: params.id,
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}

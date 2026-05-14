import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@saas/db";

export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  await prisma.$transaction([
    prisma.tenant.update({
      where: { id: params.id },
      data: { status: "ACTIVE" },
    }),
    prisma.auditLog.create({
      data: {
        action: "RESTORE",
        entityType: "Tenant",
        entityId: params.id,
        tenantId: params.id,
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}

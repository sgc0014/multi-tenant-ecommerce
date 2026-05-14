import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@saas/db";

// Soft delete — 30 day recovery window
export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const recoveryDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.tenant.update({
      where: { id: params.id },
      data: {
        status: "DELETED",
        deletedAt: new Date(),
        deletionReason: "Platform admin action",
      },
    }),
    prisma.auditLog.create({
      data: {
        action: "DELETE",
        entityType: "Tenant",
        entityId: params.id,
        tenantId: params.id,
        metadata: { recoveryDeadline: recoveryDate.toISOString() },
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}

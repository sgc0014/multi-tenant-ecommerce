import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { z } from "zod";

const updatePlanSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  price: z.number().min(0).optional(),
  maxProducts: z.number().int().min(-1).optional(),
  maxOrders: z.number().int().min(-1).optional(),
  maxStaff: z.number().int().min(1).optional(),
  customDomain: z.boolean().optional(),
  analyticsAccess: z.boolean().optional(),
  apiAccess: z.boolean().optional(),
  emailMarketing: z.boolean().optional(),
  prioritySupport: z.boolean().optional(),
  customTheme: z.boolean().optional(),
  abandonedCart: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updatePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const plan = await prisma.plan.findUnique({ where: { id: params.id } });
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const updated = await prisma.plan.update({
    where: { id: params.id },
    data: parsed.data,
  });

  return NextResponse.json(updated);
}

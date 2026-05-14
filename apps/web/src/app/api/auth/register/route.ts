import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@saas/db";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { sendWelcomeEmail } from "@saas/emails";

const registerSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(100),
});

export async function POST(req: NextRequest) {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id");
  const tenantSlug = heads.get("x-tenant-slug");

  if (!tenantId) {
    return NextResponse.json({ error: "Store not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { firstName, lastName, email, password } = parsed.data;

  // Check for existing customer
  const existing = await prisma.customer.findFirst({
    where: { email, tenantId },
  });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const customer = await prisma.customer.create({
    data: {
      tenantId,
      firstName,
      lastName,
      email,
      passwordHash,
      isActive: true,
    },
  });

  // Send welcome email
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { store: true },
  });
  const storeName = tenant?.store?.name ?? tenant?.name ?? "Our Store";

  await sendWelcomeEmail(email, {
    storeName,
    firstName,
    dashboardUrl: `${req.nextUrl.origin}/account`,
  }).catch(console.error);

  return NextResponse.json({ success: true, customerId: customer.id }, { status: 201 });
}

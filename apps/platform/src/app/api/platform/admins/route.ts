import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@saas/db";
import { z } from "zod";
import bcrypt from "bcryptjs";

const createAdminSchema = z.object({
  email: z.string().email(),
  name: z.string().max(100).optional(),
  password: z.string().min(8),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.platformAdmin.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return NextResponse.json({ error: "Email already in use" }, { status: 409 });
  }

  const hashed = await bcrypt.hash(parsed.data.password, 12);

  const admin = await prisma.platformAdmin.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      password: hashed,
    },
    select: { id: true, email: true, name: true, createdAt: true },
  });

  return NextResponse.json(admin, { status: 201 });
}

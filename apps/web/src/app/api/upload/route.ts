import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { generatePresignedUploadUrl, type UploadType } from "@/lib/r2";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["product", "store-logo", "store-banner", "category"]),
  contentType: z.enum([
    "image/jpeg", "image/png", "image/webp", "image/avif", "image/svg+xml",
  ]),
});

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json() as unknown;
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const result = await generatePresignedUploadUrl(
      session.user.tenantId,
      parsed.data.type as UploadType,
      parsed.data.contentType
    );
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { tenantOnboardSchema } from "@saas/validators";
import { onboardTenant } from "@/server/routers/tenant";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as unknown;
    const parsed = tenantOnboardSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await onboardTenant(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    const isConflict = message.includes("already") || message.includes("taken");
    return NextResponse.json({ error: message }, { status: isConflict ? 409 : 500 });
  }
}

/**
 * Server-side tRPC caller for use in Server Components / Route Handlers.
 * Does NOT require network round-trip — calls procedures directly.
 */
import { appRouter } from "@/server/root";
import { createTRPCContext } from "@/server/trpc";
import { headers } from "next/headers";

export async function getServerTRPC() {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  const ctx = await createTRPCContext({
    req: {
      headers: {
        "x-tenant-id": tenantId,
        "x-tenant-slug": tenantSlug,
      },
    } as unknown as Parameters<typeof createTRPCContext>[0]["req"],
    res: {} as Parameters<typeof createTRPCContext>[0]["res"],
  });

  return appRouter.createCaller(ctx);
}

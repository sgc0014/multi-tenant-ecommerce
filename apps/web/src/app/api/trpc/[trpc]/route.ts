import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";
import { appRouter } from "@/server/root";
import { createTRPCContext } from "@/server/trpc";

const handler = (req: NextRequest) =>
  fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () =>
      createTRPCContext({
        req: req as unknown as Parameters<typeof createTRPCContext>[0]["req"],
        res: {} as Parameters<typeof createTRPCContext>[0]["res"],
      }),
    onError:
      process.env["NODE_ENV"] === "development"
        ? ({ path, error }) => {
            console.error(`[tRPC] Error at /api/trpc/${path}:`, error);
          }
        : undefined,
  });

export { handler as GET, handler as POST };

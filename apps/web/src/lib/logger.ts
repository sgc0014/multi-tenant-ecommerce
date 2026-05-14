import pino from "pino";

export const logger = pino({
  level: process.env["NODE_ENV"] === "production" ? "info" : "debug",
  ...(process.env["NODE_ENV"] !== "production" && {
    transport: {
      target: "pino-pretty",
      options: { colorize: true },
    },
  }),
});

/**
 * Creates a child logger with tenant context.
 * Every log entry includes tenantId for traceability.
 */
export function tenantLogger(tenantId: string, extra?: Record<string, unknown>) {
  return logger.child({ tenantId, ...extra });
}

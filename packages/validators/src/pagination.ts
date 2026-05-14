import { z } from "zod";

export const cursorPaginationSchema = z.object({
  cursor: z.string().cuid().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const searchSchema = z.object({
  query: z.string().min(1).max(200),
  limit: z.number().int().min(1).max(50).default(10),
  cursor: z.string().cuid().optional(),
});

export type CursorPaginationInput = z.infer<typeof cursorPaginationSchema>;
export type SearchInput = z.infer<typeof searchSchema>;

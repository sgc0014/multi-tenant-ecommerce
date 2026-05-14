import { z } from "zod";

export const slugSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/, "Slug must be lowercase alphanumeric with hyphens");

export const tenantOnboardSchema = z.object({
  name: z.string().min(2).max(100),
  slug: slugSchema,
  email: z.string().email(),
  password: z.string().min(8).max(128),
  planId: z.string().cuid().optional(),
});

export const tenantUpdateSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED", "PENDING"]).optional(),
});

export const domainVerifySchema = z.object({
  domain: z
    .string()
    .min(4)
    .max(253)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9-_.]*\.[a-zA-Z]{2,}$/, "Invalid domain format"),
});

export const domainTxtVerifySchema = z.object({
  domainId: z.string().cuid(),
});

export type TenantOnboardInput = z.infer<typeof tenantOnboardSchema>;
export type TenantUpdateInput = z.infer<typeof tenantUpdateSchema>;
export type DomainVerifyInput = z.infer<typeof domainVerifySchema>;

import { type NextAuthOptions, type DefaultSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@saas/db";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { cacheTenant } from "./redis";
import { tenantLogger } from "./logger";

// ──────────────────────────────────────────────────────────────
// Augment NextAuth session with tenant + customer context
// ──────────────────────────────────────────────────────────────

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      tenantId: string;
      tenantSlug: string;
    } & DefaultSession["user"];
  }
  interface User {
    id: string;
    role: string;
    tenantId: string;
    tenantSlug: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: string;
    tenantId: string;
    tenantSlug: string;
  }
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  tenantSlug: z.string().optional(),
});

// ──────────────────────────────────────────────────────────────
// Auth options — supports storefront Customer login
// ──────────────────────────────────────────────────────────────

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: {
    signIn: "/auth/login",
    error: "/auth/error",
  },

  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        tenantSlug: { label: "Tenant Slug", type: "text" },
      },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        // Resolve tenant from header or credential
        const tenantSlug =
          parsed.data.tenantSlug ||
          (req.headers?.["x-tenant-slug"] as string | undefined) ||
          "";

        const tenant = await prisma.tenant.findUnique({
          where: { slug: tenantSlug },
          select: { id: true, slug: true, status: true },
        });

        if (!tenant || tenant.status !== "ACTIVE") return null;

        // Cache the tenant lookup
        await cacheTenant({ id: tenant.id, slug: tenant.slug, status: tenant.status });

        // Authenticate against Customer model
        const customer = await prisma.customer.findFirst({
          where: { email, tenantId: tenant.id, isActive: true },
          select: { id: true, email: true, firstName: true, lastName: true, passwordHash: true, isActive: true },
        });

        if (!customer || !customer.passwordHash || !customer.isActive) return null;

        const ok = await bcrypt.compare(password, customer.passwordHash);
        if (!ok) return null;

        tenantLogger(tenant.id).info({ email }, "Customer authenticated");

        return {
          id: customer.id,
          email: customer.email,
          name: `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim() || customer.email,
          role: "CUSTOMER",
          tenantId: tenant.id,
          tenantSlug: tenant.slug,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.tenantSlug = user.tenantSlug;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.tenantId = token.tenantId;
        session.user.tenantSlug = token.tenantSlug;
      }
      return session;
    },
  },
};

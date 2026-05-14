import { type NextAuthOptions, type DefaultSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@saas/db";
import bcrypt from "bcryptjs";
import { loginSchema } from "@saas/validators";
import { Redis } from "@upstash/redis";
import { CACHE_TTL } from "@saas/config";

// ──────────────────────────────────────────────────────────────
// Augment NextAuth types — must be duplicated per-app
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

// ──────────────────────────────────────────────────────────────
// Shared Redis instance (thin — just for tenant caching)
// ──────────────────────────────────────────────────────────────

const redis = new Redis({
  url: process.env["UPSTASH_REDIS_REST_URL"]!,
  token: process.env["UPSTASH_REDIS_REST_TOKEN"]!,
});

// ──────────────────────────────────────────────────────────────
// Auth options — admin app only allows OWNER / ADMIN / STAFF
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
        tenantSlug: { label: "Store Slug", type: "text" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password, tenantSlug } = parsed.data;

        // Resolve tenant
        const tenant = await prisma.tenant.findUnique({
          where: { slug: tenantSlug ?? "" },
          select: { id: true, slug: true, status: true },
        });
        if (!tenant || tenant.status !== "ACTIVE") return null;

        // Warm Redis cache for tenant
        await redis.set(
          `tenant:slug:${tenant.slug}`,
          { id: tenant.id, slug: tenant.slug, status: tenant.status },
          { ex: CACHE_TTL.TENANT }
        );

        const user = await prisma.user.findFirst({
          where: { email, tenantId: tenant.id },
        });

        if (!user || !user.password || !user.isActive) return null;
        if (!["OWNER", "ADMIN", "STAFF"].includes(user.role)) return null;

        const ok = await bcrypt.compare(password, user.password);
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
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

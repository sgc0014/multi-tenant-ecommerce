import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, adminProcedure, ownerProcedure } from "../trpc";
import { prisma } from "@saas/db";
import { sendWelcomeEmail } from "@saas/emails";
import { tenantOnboardSchema } from "@saas/validators";
import { cacheTenant } from "@/lib/redis";
import Stripe from "stripe";
import bcrypt from "bcryptjs";

const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!, { apiVersion: "2024-04-10" });

export const tenantRouter = router({
  // ── Stripe Connect: start onboarding ─────────────────────────
  stripeConnectOnboard: ownerProcedure.mutation(async ({ ctx }) => {
    const tenant = await ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      include: { store: true },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });

    let accountId = tenant.stripeAccountId;

    if (!accountId) {
      // Create Stripe Connect account
      const account = await stripe.accounts.create({
        type: "express",
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_type: "individual",
        metadata: { tenantId: tenant.id, tenantSlug: tenant.slug },
      });
      accountId = account.id;

      await ctx.db.tenant.update({
        where: { id: tenant.id },
        data: { stripeAccountId: accountId },
      });
    }

    // Create account link for onboarding redirect
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${process.env["NEXT_PUBLIC_APP_URL"]}/admin/settings/payments?refresh=1`,
      return_url: `${process.env["NEXT_PUBLIC_APP_URL"]}/admin/settings/payments?success=1`,
      type: "account_onboarding",
    });

    return { url: accountLink.url };
  }),

  // ── Stripe Connect: check status ──────────────────────────────
  stripeStatus: ownerProcedure.query(async ({ ctx }) => {
    const tenant = await ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      select: {
        stripeAccountId: true,
        stripeOnboardingDone: true,
        stripeChargesEnabled: true,
        stripePayoutsEnabled: true,
      },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND" });

    if (tenant.stripeAccountId) {
      // Sync live Stripe account status
      const account = await stripe.accounts.retrieve(tenant.stripeAccountId);
      const chargesEnabled = account.charges_enabled;
      const payoutsEnabled = account.payouts_enabled;
      const onboardingDone = account.details_submitted;

      if (
        chargesEnabled !== tenant.stripeChargesEnabled ||
        payoutsEnabled !== tenant.stripePayoutsEnabled
      ) {
        await ctx.db.tenant.update({
          where: { id: ctx.tenantId },
          data: {
            stripeChargesEnabled: chargesEnabled,
            stripePayoutsEnabled: payoutsEnabled,
            stripeOnboardingDone: onboardingDone,
          },
        });
      }

      return { chargesEnabled, payoutsEnabled, onboardingDone };
    }

    return { chargesEnabled: false, payoutsEnabled: false, onboardingDone: false };
  }),

  // ── Admin: tenant info ────────────────────────────────────────
  info: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.tenant.findUnique({
      where: { id: ctx.tenantId },
      include: {
        plan: true,
        store: true,
        domains: { where: { status: "VERIFIED" } },
      },
    });
  }),
});

// ──────────────────────────────────────────────────────────────
// Tenant onboarding — public API (not tRPC, called from landing)
// Exposed at POST /api/tenants/onboard
// ──────────────────────────────────────────────────────────────

export async function onboardTenant(input: {
  name: string;
  slug: string;
  email: string;
  password: string;
  planId?: string;
}) {
  const { name, slug, email, password, planId } = input;

  // Check slug uniqueness
  const existingTenant = await prisma.tenant.findUnique({ where: { slug } });
  if (existingTenant) throw new Error("Slug already taken");

  // Check email uniqueness (across platform)
  const existingUser = await prisma.user.findFirst({ where: { email } });
  if (existingUser) throw new Error("Email already registered");

  // Get default free plan
  const plan = planId
    ? await prisma.plan.findUnique({ where: { id: planId } })
    : await prisma.plan.findUnique({ where: { name: "FREE" } });

  if (!plan) throw new Error("Plan not found");

  const passwordHash = await bcrypt.hash(password, 12);

  // Create tenant, store, user, settings, theme in a transaction
  const result = await prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.create({
      data: {
        name,
        slug,
        status: "ACTIVE",
        planId: plan.id,
      },
    });

    const user = await tx.user.create({
      data: {
        tenantId: tenant.id,
        email,
        password: passwordHash,
        role: "OWNER",
        emailVerified: new Date(),
      },
    });

    // Create default store
    await tx.store.create({
      data: {
        tenantId: tenant.id,
        name,
        email,
        currency: "USD",
        countryCode: "US",
      },
    });

    // Default settings
    await tx.storeSetting.create({ data: { tenantId: tenant.id } });

    // Default theme
    await tx.storeTheme.create({ data: { tenantId: tenant.id } });

    return { tenant, user };
  });

  // Cache tenant
  await cacheTenant({ id: result.tenant.id, slug: result.tenant.slug, status: "ACTIVE" });

  // Send welcome email (non-blocking)
  const dashboardUrl = `${process.env["NEXT_PUBLIC_APP_URL"]}/admin`;
  sendWelcomeEmail(email, {
    storeName: name,
    merchantName: name,
    dashboardUrl,
    planName: plan.displayName,
  }).catch(console.error);

  return { tenantId: result.tenant.id, userId: result.user.id };
}

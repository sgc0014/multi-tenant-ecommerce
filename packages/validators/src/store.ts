import { z } from "zod";

export const updateStoreSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(5000).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(20).optional(),
  currency: z.string().length(3).optional(),
  countryCode: z.string().length(2).optional(),
  timezone: z.string().max(100).optional(),
  addressLine1: z.string().max(255).optional(),
  addressLine2: z.string().max(255).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  country: z.string().max(100).optional(),
  metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(500).optional(),
});

export const updateThemeSchema = z.object({
  layout: z.enum(["classic", "modern", "minimal"]).optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  fontFamily: z.string().max(100).optional(),
  headingFont: z.string().max(100).optional(),
  borderRadius: z.string().max(20).optional(),
  customCss: z.string().max(50000).optional(),
  heroBannerImage: z.string().url().optional(),
  heroBannerTitle: z.string().max(200).optional(),
  heroBannerSubtitle: z.string().max(500).optional(),
  heroBannerCta: z.string().max(100).optional(),
  heroBannerCtaUrl: z.string().url().optional(),
});

export const updateSettingsSchema = z.object({
  guestCheckout: z.boolean().optional(),
  requirePhoneNumber: z.boolean().optional(),
  inventoryTracking: z.boolean().optional(),
  lowStockThreshold: z.number().int().min(0).max(9999).optional(),
  outOfStockPurchase: z.boolean().optional(),
  stripeEnabled: z.boolean().optional(),
  applePay: z.boolean().optional(),
  googlePay: z.boolean().optional(),
  codEnabled: z.boolean().optional(),
  orderConfirmationEmail: z.boolean().optional(),
  shippingNotification: z.boolean().optional(),
  refundNotification: z.boolean().optional(),
  reviewNotification: z.boolean().optional(),
  lowStockAlert: z.boolean().optional(),
});

export const createShippingZoneSchema = z.object({
  name: z.string().min(1).max(100),
  countries: z.array(z.string().length(2)).min(1),
  isDefault: z.boolean().default(false),
  rates: z.array(
    z.object({
      name: z.string().min(1).max(100),
      type: z.enum(["FLAT_RATE", "FREE", "CALCULATED", "PRICE_BASED", "WEIGHT_BASED"]),
      price: z.number().min(0).multipleOf(0.01),
      minOrderAmount: z.number().min(0).optional(),
      maxOrderAmount: z.number().min(0).optional(),
      estimatedDaysMin: z.number().int().min(0).optional(),
      estimatedDaysMax: z.number().int().min(0).optional(),
    })
  ),
});

export const createTaxRuleSchema = z.object({
  name: z.string().min(1).max(100),
  rate: z.number().min(0).max(100).multipleOf(0.01),
  country: z.string().length(2),
  state: z.string().max(100).optional(),
  isDefault: z.boolean().default(false),
});

export const createCouponSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[A-Z0-9_-]+$/, "Code must be uppercase alphanumeric"),
  type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING", "BUY_X_GET_Y"]),
  value: z.number().min(0).multipleOf(0.01),
  minOrderAmount: z.number().min(0).optional(),
  maxDiscountAmount: z.number().min(0).optional(),
  usageLimit: z.number().int().min(1).optional(),
  perUserLimit: z.number().int().min(1).optional(),
  isActive: z.boolean().default(true),
  startsAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
  productIds: z.array(z.string().cuid()).default([]),
  categoryIds: z.array(z.string().cuid()).default([]),
});

export const announcementSchema = z.object({
  message: z.string().min(1).max(500),
  linkUrl: z.string().url().optional(),
  linkText: z.string().max(100).optional(),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#000000"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff"),
  isActive: z.boolean().default(true),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

export type UpdateStoreInput = z.infer<typeof updateStoreSchema>;
export type UpdateThemeInput = z.infer<typeof updateThemeSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type CreateShippingZoneInput = z.infer<typeof createShippingZoneSchema>;
export type CreateTaxRuleInput = z.infer<typeof createTaxRuleSchema>;
export type CreateCouponInput = z.infer<typeof createCouponSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;

// ──────────────────────────────────────────────────────────────
// Shared platform configuration
// ──────────────────────────────────────────────────────────────

export const APP_NAME = "SaaS Commerce";
export const APP_DOMAIN = process.env["NEXT_PUBLIC_APP_DOMAIN"] ?? "yoursaas.com";
export const APP_URL = process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000";

// Tenant-related
export const TENANT_SLUG_MIN_LENGTH = 3;
export const TENANT_SLUG_MAX_LENGTH = 63;
export const TENANT_RECOVERY_WINDOW_DAYS = 30;

// Pagination
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// Cache TTLs (seconds)
export const CACHE_TTL = {
  CATALOG: 300,        // 5 min — product lists
  PRODUCT: 60,         // 1 min — individual product
  TENANT: 3600,        // 1 hr — tenant config
  ANALYTICS: 900,      // 15 min — analytics data
  CART: 86400,         // 1 day — cart data
  SESSION: 86400 * 7,  // 7 days — user session
} as const;

// Rate limiting (requests per window)
export const RATE_LIMITS = {
  STOREFRONT: { requests: 500, window: 60 },    // per IP
  CHECKOUT: { requests: 10, window: 60 },        // per IP — anti-fraud
  AUTH: { requests: 10, window: 60 },            // per IP
  ADMIN_API: { requests: 200, window: 60 },      // per tenant
  WEBHOOK: { requests: 100, window: 60 },        // per tenant
} as const;

// Order number prefix
export const ORDER_NUMBER_PREFIX = "ORD";

// File upload limits (bytes)
export const UPLOAD_LIMITS = {
  PRODUCT_IMAGE: 10 * 1024 * 1024,  // 10 MB
  STORE_LOGO: 2 * 1024 * 1024,      // 2 MB
  CSV_IMPORT: 5 * 1024 * 1024,      // 5 MB
} as const;

// Stripe
export const STRIPE_PLATFORM_FEE_PERCENT = 2.5; // 2.5% application fee

// Inventory
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

// Currencies supported
export const SUPPORTED_CURRENCIES = [
  "USD", "EUR", "GBP", "CAD", "AUD", "JPY", "INR", "BRL", "MXN", "SGD",
  "HKD", "CHF", "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "RON",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

// Countries (ISO 3166-1 alpha-2)
export const SUPPORTED_COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
  { code: "IN", name: "India" },
  { code: "BR", name: "Brazil" },
  { code: "SG", name: "Singapore" },
  { code: "NL", name: "Netherlands" },
  { code: "SE", name: "Sweden" },
  { code: "NO", name: "Norway" },
  { code: "DK", name: "Denmark" },
  { code: "CH", name: "Switzerland" },
  { code: "NZ", name: "New Zealand" },
  { code: "MX", name: "Mexico" },
  { code: "PL", name: "Poland" },
] as const;

// Error codes
export const ERROR_CODES = {
  TENANT_NOT_FOUND: "TENANT_NOT_FOUND",
  TENANT_SUSPENDED: "TENANT_SUSPENDED",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  RATE_LIMITED: "RATE_LIMITED",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  INVENTORY_INSUFFICIENT: "INVENTORY_INSUFFICIENT",
  COUPON_INVALID: "COUPON_INVALID",
  COUPON_EXPIRED: "COUPON_EXPIRED",
  STRIPE_ERROR: "STRIPE_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// App error class
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly metadata?: Record<string, unknown>;

  constructor({
    code,
    message,
    statusCode = 400,
    metadata,
  }: {
    code: ErrorCode;
    message: string;
    statusCode?: number;
    metadata?: Record<string, unknown>;
  }) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.statusCode = statusCode;
    this.metadata = metadata;
  }

  toJSON() {
    return {
      error: {
        code: this.code,
        message: this.message,
        ...(this.metadata ? { metadata: this.metadata } : {}),
      },
    };
  }
}

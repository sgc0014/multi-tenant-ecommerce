/**
 * Cloudflare R2 file upload utility.
 * Uses S3-compatible API via aws4fetch.
 */
import { AwsClient } from "aws4fetch";
import { UPLOAD_LIMITS } from "@saas/config";

const R2_ACCOUNT_ID = process.env["R2_ACCOUNT_ID"]!;
const R2_ACCESS_KEY_ID = process.env["R2_ACCESS_KEY_ID"]!;
const R2_SECRET_ACCESS_KEY = process.env["R2_SECRET_ACCESS_KEY"]!;
const R2_BUCKET_NAME = process.env["R2_BUCKET_NAME"]!;
const R2_PUBLIC_URL = process.env["R2_PUBLIC_URL"]!;

const r2 = new AwsClient({
  accessKeyId: R2_ACCESS_KEY_ID,
  secretAccessKey: R2_SECRET_ACCESS_KEY,
  region: "auto",
  service: "s3",
});

const R2_ENDPOINT = `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;

export type UploadType = "product" | "store-logo" | "store-banner" | "category";

const ALLOWED_TYPES: Record<UploadType, string[]> = {
  product: ["image/jpeg", "image/png", "image/webp", "image/avif"],
  "store-logo": ["image/jpeg", "image/png", "image/svg+xml", "image/webp"],
  "store-banner": ["image/jpeg", "image/png", "image/webp"],
  category: ["image/jpeg", "image/png", "image/webp"],
};

const MAX_SIZES: Record<UploadType, number> = {
  product: UPLOAD_LIMITS.PRODUCT_IMAGE,
  "store-logo": UPLOAD_LIMITS.STORE_LOGO,
  "store-banner": UPLOAD_LIMITS.PRODUCT_IMAGE,
  category: UPLOAD_LIMITS.STORE_LOGO,
};

export interface UploadResult {
  url: string;
  key: string;
  size: number;
}

/**
 * Upload a file to R2 with tenant-scoped path:
 * {tenantId}/{type}/{uuid}.{ext}
 */
export async function uploadFile(
  file: File,
  tenantId: string,
  type: UploadType
): Promise<UploadResult> {
  // Validate MIME type
  if (!ALLOWED_TYPES[type].includes(file.type)) {
    throw new Error(`Invalid file type: ${file.type}`);
  }

  // Validate size
  if (file.size > MAX_SIZES[type]) {
    throw new Error(`File too large. Max ${MAX_SIZES[type] / 1024 / 1024}MB`);
  }

  const ext = file.name.split(".").pop() ?? "jpg";
  const key = `${tenantId}/${type}/${crypto.randomUUID()}.${ext}`;
  const url = `${R2_ENDPOINT}/${R2_BUCKET_NAME}/${key}`;

  const arrayBuffer = await file.arrayBuffer();

  const response = await r2.fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
      "Content-Length": String(file.size),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: arrayBuffer,
  });

  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
  }

  return {
    url: `${R2_PUBLIC_URL}/${key}`,
    key,
    size: file.size,
  };
}

/**
 * Delete a file from R2 by its key.
 */
export async function deleteFile(key: string): Promise<void> {
  const url = `${R2_ENDPOINT}/${R2_BUCKET_NAME}/${key}`;
  await r2.fetch(url, { method: "DELETE" });
}

/**
 * Generate a pre-signed upload URL (for direct browser → R2 uploads).
 * Valid for 10 minutes.
 */
export async function generatePresignedUploadUrl(
  tenantId: string,
  type: UploadType,
  contentType: string
): Promise<{ uploadUrl: string; publicUrl: string; key: string }> {
  if (!ALLOWED_TYPES[type].includes(contentType)) {
    throw new Error(`Invalid content type: ${contentType}`);
  }

  const ext = contentType.split("/")[1] ?? "jpg";
  const key = `${tenantId}/${type}/${crypto.randomUUID()}.${ext}`;
  const objectUrl = `${R2_ENDPOINT}/${R2_BUCKET_NAME}/${key}`;

  // Create pre-signed URL
  const signed = await r2.sign(
    new Request(objectUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
    }),
    { aws: { signQuery: true, allHeaders: true } }
  );

  return {
    uploadUrl: signed.url,
    publicUrl: `${R2_PUBLIC_URL}/${key}`,
    key,
  };
}

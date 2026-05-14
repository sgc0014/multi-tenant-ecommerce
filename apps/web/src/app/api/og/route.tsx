import { ImageResponse } from "@vercel/og";
import { type NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const title = searchParams.get("title") ?? "Product";
  const price = searchParams.get("price") ?? "";
  const image = searchParams.get("image") ?? "";
  const store = searchParams.get("store") ?? "Store";

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          backgroundColor: "#ffffff",
          fontFamily: "Inter, sans-serif",
        }}
      >
        {/* Left: Product info */}
        <div
          style={{
            display: "flex",
            flex: 1,
            padding: "60px",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <p style={{ fontSize: 20, color: "#6b7280", margin: 0 }}>{store}</p>
            <h1
              style={{
                fontSize: 56,
                fontWeight: 700,
                color: "#111827",
                marginTop: 16,
                lineHeight: 1.1,
                maxWidth: 600,
              }}
            >
              {title}
            </h1>
            {price && (
              <p style={{ fontSize: 36, fontWeight: 600, color: "#111827", marginTop: 20 }}>
                {price}
              </p>
            )}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                backgroundColor: "#10b981",
              }}
            />
            <p style={{ fontSize: 18, color: "#6b7280", margin: 0 }}>In Stock</p>
          </div>
        </div>

        {/* Right: Product image */}
        {image && (
          <div
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              width: "45%",
              display: "flex",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image}
              alt={title}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}

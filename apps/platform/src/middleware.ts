import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(req: NextRequest) {
  const token = await getToken({ req });
  const pathname = req.nextUrl.pathname;

  if (pathname.startsWith("/platform") && !pathname.startsWith("/platform/auth")) {
    if (!token) {
      return NextResponse.redirect(new URL("/platform/auth/login", req.url));
    }
    // Only platform admins can access
    if (token["isPlatformAdmin"] !== true) {
      return NextResponse.redirect(new URL("/platform/auth/unauthorized", req.url));
    }
  }

  return NextResponse.next();
}

export const config = { matcher: ["/platform/:path*"] };

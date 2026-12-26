import { NextResponse } from "next/server";
import { jwtVerify } from "jose";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "hhfoundation-default-fallback-secret-key-12345"
);

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  // Protect admin and API routes
  if (pathname.startsWith("/admin") || pathname.startsWith("/api")) {
    const sessionCookie = request.cookies.get("admin_session")?.value;

    if (!sessionCookie) {
      if (pathname.startsWith("/api")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = ""; // clear all search params to keep URL clean
      return NextResponse.redirect(url);
    }

    try {
      const { payload } = await jwtVerify(sessionCookie, SECRET, {
        algorithms: ["HS256"],
      });

      if (payload.role !== "ADMIN") {
        if (pathname.startsWith("/api")) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.search = "";
        return NextResponse.redirect(url);
      }
    } catch (error) {
      if (pathname.startsWith("/api")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
};

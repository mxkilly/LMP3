import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const canonical = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (canonical && process.env.VERCEL_ENV === "production") {
    const canonicalUrl = new URL(canonical);
    const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
    if (host?.endsWith(".vercel.app") && host !== canonicalUrl.hostname.toLowerCase()) {
      const destination = new URL(request.nextUrl.pathname + request.nextUrl.search, canonicalUrl);
      return NextResponse.redirect(destination, 308);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-lampsi-pathname", request.nextUrl.pathname);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const adminPath = request.nextUrl.pathname.replace(/\/+$/, "") || "/admin";
  if (
    (adminPath === "/admin" || adminPath.startsWith("/admin/")) &&
    adminPath !== "/admin/login" &&
    adminPath !== "/admin/register"
  ) {
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};

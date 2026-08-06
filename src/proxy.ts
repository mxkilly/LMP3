import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const canonical = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (!canonical || process.env.VERCEL_ENV !== "production") return NextResponse.next();

  const canonicalUrl = new URL(canonical);
  const host = request.headers.get("host")?.split(":")[0]?.toLowerCase();
  if (host?.endsWith(".vercel.app") && host !== canonicalUrl.hostname.toLowerCase()) {
    const destination = new URL(request.nextUrl.pathname + request.nextUrl.search, canonicalUrl);
    return NextResponse.redirect(destination, 308);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)"],
};

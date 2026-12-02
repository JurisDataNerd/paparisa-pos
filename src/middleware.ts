import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const has = req.cookies.has("ppr_session");
  const { pathname } = req.nextUrl;
  if (!has && pathname !== "/login" && pathname !== "/menu" && !pathname.startsWith("/menu/") && !pathname.startsWith("/api/mobile/") && !pathname.startsWith("/api/sync/") && pathname !== "/api/health")
    return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next|products/|uploads/|icons/|sw\\.js|manifest\\.webmanifest|favicon|.*\\.(?:png|jpg|jpeg|svg|webp|ico)).*)"],
};

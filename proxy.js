import { NextResponse } from "next/server";

export function proxy(request) {
  const { pathname, searchParams } = request.nextUrl;

  // Session cookie names used by Auth.js / NextAuth
  const sessionToken =
    request.cookies.get("authjs.session-token")?.value ||
    request.cookies.get("__Secure-authjs.session-token")?.value ||
    request.cookies.get("next-auth.session-token")?.value ||
    request.cookies.get("__Secure-next-auth.session-token")?.value;

  const isAuthPage =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password";
  const isAdminPage = pathname.startsWith("/admin");

  if (isAuthPage) {
    if (sessionToken) {
      const callbackUrl = searchParams.get("callbackUrl");
      const targetUrl = callbackUrl && callbackUrl.startsWith("/") ? callbackUrl : "/";
      return NextResponse.redirect(new URL(targetUrl, request.url));
    }

    // Prevent caching login / signup page in browser back-forward cache (bfcache)
    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    response.headers.set("Pragma", "no-cache");
    response.headers.set("Expires", "0");
    ensureSessionCookie(request, response);
    return response;
  }

  if (isAdminPage && !sessionToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const response = NextResponse.next();
  ensureSessionCookie(request, response);
  return response;
}

function ensureSessionCookie(request, response) {
  if (!request.cookies.get("campus_events_session")?.value) {
    const sessionId = crypto.randomUUID();
    response.cookies.set("campus_events_session", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files with extensions (e.g. .svg, .png, .jpg)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};

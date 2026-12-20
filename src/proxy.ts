import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { loginHref, routes } from "@/config/routes";

/**
 * Routing by "signed in or not", from the session cookie alone (no database here: fast, and the
 * pages check the session for real):
 *  - "/" with a session cookie → the account's home (app/home) at the same URL; guests get the
 *    static landing;
 *  - the account's pages (home, profile, the pack, /admin) without a cookie → the sign-in page
 *    (/admin then checks for real that it's an admin).
 * A stale cookie (expired session) is harmless: the home page then shows the landing, and the
 * profile sends to sign-in, which this proxy never bounces back.
 */
export function proxy(request: NextRequest) {
  const signedIn = Boolean(getSessionCookie(request));
  const { pathname } = request.nextUrl;

  if (pathname === routes.home) {
    return signedIn ? NextResponse.rewrite(new URL(routes.dashboard, request.url)) : NextResponse.next();
  }
  if (!signedIn) {
    // The panel and the pack bring the visitor back to the page they asked for
    const back = pathname.startsWith(routes.admin.overview) || pathname === routes.pack;
    const login = back ? loginHref(pathname) : routes.login;
    return NextResponse.redirect(new URL(login, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/home", "/profile", "/pack", "/admin/:path*"],
};

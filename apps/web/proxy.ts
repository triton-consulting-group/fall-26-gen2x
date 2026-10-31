import { NextResponse, type NextRequest } from "next/server";
import { isAdminAuthorized } from "@/lib/admin/basic-auth";

/**
 * Temporary shared password for /admin (HTTP Basic auth, any username).
 * The admin pages read every table with the service role key, so they must never be public.
 * Replace with real admin sign-in (#68).
 */
export function proxy(request: NextRequest) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    return new NextResponse("Admin is locked: set ADMIN_PASSWORD to enable it.", { status: 503 });
  }
  if (isAdminAuthorized(request.headers.get("authorization"), password)) return NextResponse.next();

  return new NextResponse("Authentication required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Match.Bio admin", charset="UTF-8"' },
  });
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};

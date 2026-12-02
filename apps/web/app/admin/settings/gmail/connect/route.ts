import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminDb } from "@/lib/admin/db";
import { missingSetup } from "@/lib/email/connection";
import { authorizationUrl, googleCredentials } from "@/lib/email/gmail";
import { redirectUri, STATE_COOKIE } from "@/lib/email/oauth";

/** Start connecting the Gen2X Gmail inbox: send the admin to Google's consent page. */
export async function GET(request: NextRequest) {
  await requireAdminDb();
  const creds = googleCredentials();
  if (!creds || missingSetup().length) return NextResponse.redirect(new URL("/admin/settings?gmail=not_configured", request.url));

  // A random state, checked on the way back, so only a flow started here can connect an inbox.
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(authorizationUrl(creds, redirectUri(request), state));
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/admin/settings/gmail",
    maxAge: 600,
  });
  return response;
}

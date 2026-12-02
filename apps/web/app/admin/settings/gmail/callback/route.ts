import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminDb } from "@/lib/admin/db";
import { saveGmailConnection } from "@/lib/email/connection";
import { exchangeCode, googleCredentials } from "@/lib/email/gmail";
import { redirectUri, STATE_COOKIE } from "@/lib/email/oauth";

/** Google sends the admin back here after the consent page. Store the inbox's token and return to Settings. */
export async function GET(request: NextRequest) {
  const db = await requireAdminDb();
  const back = (result: string) => {
    const response = NextResponse.redirect(new URL(`/admin/settings?gmail=${result}`, request.url));
    response.cookies.delete({ name: STATE_COOKIE, path: "/admin/settings/gmail" });
    return response;
  };

  const params = request.nextUrl.searchParams;
  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  const state = params.get("state") ?? "";
  if (!expected || expected.length !== state.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(state))) return back("expired");
  if (params.get("error")) return back("denied");

  const creds = googleCredentials();
  const code = params.get("code");
  if (!creds || !code) return back("failed");
  try {
    await saveGmailConnection(db, await exchangeCode(creds, code, redirectUri(request)));
    return back("connected");
  } catch (error) {
    console.error("[admin] gmail connect failed", (error as Error).message);
    return back("failed");
  }
}

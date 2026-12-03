import type { NextRequest } from "next/server";

export const STATE_COOKIE = "gmail_oauth_state";
export const CALLBACK_PATH = "/admin/settings/gmail/callback";

/** Where Google sends the admin back. Must be listed in the Google OAuth client's redirect URIs. */
export function redirectUri(request: NextRequest) {
  return process.env.GOOGLE_REDIRECT_URI?.trim() || `${request.nextUrl.origin}${CALLBACK_PATH}`;
}

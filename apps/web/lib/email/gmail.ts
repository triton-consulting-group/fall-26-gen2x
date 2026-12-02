// Gmail API calls for sending intros from the Gen2X inbox. An admin connects the inbox once on the
// Settings page (Google OAuth); after that the dashboard can put an intro in the inbox's Drafts
// and send it. This is separate from system email: these messages come from Gen2X's own
// address and show up in its Sent folder.
//
// Scope: gmail.compose (create, update and send drafts; nothing can be read), plus the address
// of the connected account.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.compose"];

export type GoogleCredentials = { clientId: string; clientSecret: string };

/** Google OAuth client from the environment, or null when it isn't set up yet. */
export function googleCredentials(env: Record<string, string | undefined> = process.env): GoogleCredentials | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export class GmailError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** The Google consent page. `prompt=consent` makes Google return a refresh token every time. */
export function authorizationUrl(creds: GoogleCredentials, redirectUri: string, state: string) {
  const params = new URLSearchParams({
    client_id: creds.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${AUTH_URL}?${params}`;
}

async function tokenRequest(body: Record<string, string>) {
  const response = await fetch(TOKEN_URL, { method: "POST", body: new URLSearchParams(body), cache: "no-store" });
  const json = (await response.json().catch(() => ({}))) as Record<string, string>;
  if (!response.ok) throw new GmailError(json.error_description || json.error || `Google returned ${response.status}`, response.status);
  return json;
}

/** Trade the code from the consent page for tokens and the connected address. */
export async function exchangeCode(creds: GoogleCredentials, code: string, redirectUri: string) {
  const json = await tokenRequest({
    code,
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  if (!json.refresh_token) throw new GmailError("Google didn't return a refresh token. Remove the app's access in the Google account and connect again.", 400);
  const email = emailFromIdToken(json.id_token);
  if (!email) throw new GmailError("Google didn't say which account was connected.", 400);
  const scopes = (json.scope ?? "").split(" ");
  if (!scopes.includes("https://www.googleapis.com/auth/gmail.compose")) {
    throw new GmailError("Gmail access wasn't granted. Connect again and tick the box that lets Match.Bio manage drafts and send email.", 400);
  }
  return { refreshToken: json.refresh_token, email, scope: json.scope ?? "" };
}

/** The account's address from the ID token. It came straight from Google over TLS, so it isn't re-verified. */
export function emailFromIdToken(idToken: string | undefined) {
  const payload = idToken?.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: string; email_verified?: boolean };
    return claims.email && claims.email_verified !== false ? claims.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

export async function accessToken(creds: GoogleCredentials, refreshToken: string) {
  const json = await tokenRequest({
    refresh_token: refreshToken,
    client_id: creds.clientId,
    client_secret: creds.clientSecret,
    grant_type: "refresh_token",
  });
  return json.access_token;
}

/** Best effort: tell Google to drop the app's access. The stored token is deleted either way. */
export async function revoke(token: string) {
  await fetch(REVOKE_URL, { method: "POST", body: new URLSearchParams({ token }), cache: "no-store" }).catch(() => undefined);
}

export type OutgoingEmail = { from: string; to: string[]; subject: string; body: string };

/** Header values can't carry line breaks, or a value could add headers of its own. */
function headerValue(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

/** RFC 2047 for subjects with non-ASCII characters (é, –, ’). */
export function encodeHeader(value: string) {
  const clean = headerValue(value);
  return /^[\x00-\x7f]*$/.test(clean) ? clean : `=?UTF-8?B?${Buffer.from(clean, "utf8").toString("base64")}?=`;
}

/** A plain-text email as Gmail's API wants it: the whole RFC 2822 message, base64url-encoded. */
export function rawMessage({ from, to, subject, body }: OutgoingEmail) {
  const text = Buffer.from(body.replace(/\r?\n/g, "\r\n"), "utf8").toString("base64").replace(/.{76}/g, "$&\r\n");
  const message = [
    `From: ${headerValue(from)}`,
    `To: ${to.map(headerValue).join(", ")}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    text,
  ].join("\r\n");
  return Buffer.from(message, "utf8").toString("base64url");
}

async function gmail<T>(token: string, path: string, method: "POST" | "PUT", body: unknown): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => ({}))) as { error?: { message?: string } } & T;
  if (!response.ok) throw new GmailError(json.error?.message || `Gmail returned ${response.status}`, response.status);
  return json;
}

type Draft = { id: string; message: { id: string; threadId: string } };
type Sent = { id: string; threadId: string };

/** Put the email in Drafts, replacing the earlier draft for this intro if it's still there. */
export async function saveDraft(token: string, email: OutgoingEmail, draftId: string | null): Promise<Draft> {
  const message = { raw: rawMessage(email) };
  if (draftId) {
    try {
      return await gmail<Draft>(token, `/drafts/${encodeURIComponent(draftId)}`, "PUT", { id: draftId, message });
    } catch (error) {
      // Deleted or already sent from Gmail: start a new draft.
      if (!(error instanceof GmailError) || (error.status !== 404 && error.status !== 400)) throw error;
    }
  }
  return gmail<Draft>(token, "/drafts", "POST", { message });
}

export async function sendDraft(token: string, draftId: string): Promise<Sent> {
  return gmail<Sent>(token, "/drafts/send", "POST", { id: draftId });
}

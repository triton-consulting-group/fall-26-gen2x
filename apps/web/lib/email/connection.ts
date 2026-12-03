// The connected Gen2X inbox: one row in email_connections, read and written with the service role.
// Callers check the admin password first (requireAdminDb).

import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptToken, encryptToken, hasTokenSecret } from "./crypto.ts";
import { accessToken, googleCredentials, revoke, type GoogleCredentials } from "./gmail.ts";

export type GmailStatus =
  | { state: "connected"; email: string; connectedAt: string }
  | { state: "disconnected" }
  /** Something the developer has to set up first; `missing` says what. */
  | { state: "not_configured"; missing: string[] };

function tableMissing(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export function missingSetup(env: Record<string, string | undefined> = process.env) {
  const missing: string[] = [];
  if (!googleCredentials(env)) missing.push("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET");
  if (!hasTokenSecret(env)) missing.push("EMAIL_TOKEN_SECRET");
  return missing;
}

export async function gmailStatus(db: SupabaseClient): Promise<GmailStatus> {
  const missing = missingSetup();
  const { data, error } = await db.from("email_connections").select("email, connected_at").eq("provider", "gmail").maybeSingle();
  if (tableMissing(error)) return { state: "not_configured", missing: [...missing, "the gmail_intro_sending migration"] };
  if (error) throw error;
  if (missing.length) return { state: "not_configured", missing };
  return data ? { state: "connected", email: data.email, connectedAt: data.connected_at } : { state: "disconnected" };
}

export async function saveGmailConnection(db: SupabaseClient, connection: { email: string; refreshToken: string; scope: string }) {
  const { error } = await db.from("email_connections").upsert({
    provider: "gmail",
    email: connection.email,
    refresh_token: encryptToken(connection.refreshToken),
    scope: connection.scope,
    connected_at: new Date().toISOString(),
  });
  if (error) throw error;
}

export async function deleteGmailConnection(db: SupabaseClient) {
  const { data, error } = await db.from("email_connections").delete().eq("provider", "gmail").select("refresh_token").maybeSingle();
  if (error) throw error;
  if (data?.refresh_token) {
    try {
      await revoke(decryptToken(data.refresh_token));
    } catch {
      // A token we can't decrypt can't be used either.
    }
  }
}

/** A fresh access token for the connected inbox, plus its address. */
export async function gmailSession(db: SupabaseClient): Promise<{ token: string; email: string; creds: GoogleCredentials }> {
  const creds = googleCredentials();
  if (!creds || !hasTokenSecret()) throw new Error("Gmail isn't set up on this server yet.");
  const { data, error } = await db.from("email_connections").select("email, refresh_token").eq("provider", "gmail").maybeSingle();
  if (tableMissing(error) || (!error && !data)) throw new Error("Connect the Gen2X Gmail inbox in Settings first.");
  if (error) throw error;
  return { token: await accessToken(creds, decryptToken(data!.refresh_token)), email: data!.email, creds };
}

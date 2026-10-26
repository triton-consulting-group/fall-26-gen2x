import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Supabase client for the admin dashboard. Uses the service role key, which bypasses RLS,
 * so it must only ever run on the server (Server Components and Server Actions under /admin).
 * /admin is behind the password in proxy.ts until real admin sign-in (#68) replaces it.
 */
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Copy apps/web/.example.env to apps/web/.env.local and fill them in.",
    );
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

import { createClient } from "@supabase/supabase-js";

/**
 * Shared Supabase client for server-side code (Server Actions, Route Handlers).
 * Uses the public anon key, so every write is limited by the table's RLS policies.
 * For admin reads and edits, use createSupabaseAdminClient in ./admin.ts.
 */
export function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy apps/web/.example.env to apps/web/.env.local and fill them in.",
    );
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

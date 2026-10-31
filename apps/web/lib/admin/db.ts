import "server-only";
import { headers } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isAdminAuthorized } from "./basic-auth";

/**
 * Checks the admin password, then returns the service-role Supabase client.
 * Call this at the top of every admin read and Server Action. Reading headers also keeps
 * admin pages dynamic, so they always show the latest rows.
 */
export async function requireAdminDb() {
  const authorization = (await headers()).get("authorization");
  if (!isAdminAuthorized(authorization, process.env.ADMIN_PASSWORD)) {
    throw new Error("Unauthorized");
  }
  return createSupabaseAdminClient();
}

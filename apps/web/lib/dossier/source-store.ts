import "server-only";
import { requireAdminDb } from "@/lib/admin/db";
import { loadSources } from "./sources";

/** The dossier source list, for admin pages. Checks the admin password first. */
export async function getSources() {
  return loadSources(await requireAdminDb());
}

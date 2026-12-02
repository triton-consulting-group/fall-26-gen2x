import "server-only";
import { requireAdminDb } from "@/lib/admin/db";
import { gmailStatus } from "./connection";

/** Whether the Gen2X Gmail inbox is connected, for admin pages. Checks the admin password first. */
export async function getGmailStatus() {
  return gmailStatus(await requireAdminDb());
}

"use server";

import { revalidatePath } from "next/cache";
import { requireAdminDb } from "@/lib/admin/db";
import { deleteGmailConnection } from "@/lib/email/connection";

/** Disconnect the Gen2X inbox: delete the stored token and ask Google to revoke it. */
export async function disconnectGmailAction() {
  await deleteGmailConnection(await requireAdminDb());
  revalidatePath("/admin", "layout");
}

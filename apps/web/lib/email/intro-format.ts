// Who an intro goes to and its subject. Kept free of server code so the intro editor can use it too.

import { z } from "zod";

export type Party = { company_name: string; contact_name: string | null; email: string | null } | null;

export function introSubject(clientName: string | undefined, partnerName: string | undefined) {
  return `Introduction: ${clientName ?? "client"} and ${partnerName ?? "partner"}`;
}

const address = z.email();

/** "Ana Ruiz <ana@helix.bio>" for each contact with a valid address. Null if either is missing. */
export function introRecipients(client: Party, partner: Party) {
  const to: string[] = [];
  for (const p of [client, partner]) {
    if (!p?.email || !address.safeParse(p.email).success) return null;
    const name = p.contact_name?.replace(/["<>\r\n]/g, "").trim();
    to.push(name ? `"${name}" <${p.email}>` : p.email);
  }
  return to;
}

// Refresh public dossiers in bulk, so they stay current without anyone clicking "Refresh".
// Only companies whose dossier is older than STALE_AFTER_DAYS (or missing) are looked up.
//
//   npm run refresh-dossiers                       stale clients and approved partners
//   npm run refresh-dossiers -- --all              every client and partner, stale or not
//   npm run refresh-dossiers -- --id <uuid>        one company
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local (and
// ANTHROPIC_API_KEY for website summaries; without it the site's own description is used).

import { createClient } from "@supabase/supabase-js";
import { refreshCompany } from "../lib/dossier/persist.ts";
import { isStale } from "../lib/dossier/refresh.ts";
import { STALE_AFTER_DAYS, type CompanyType } from "../lib/dossier/types.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in apps/web/.env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const all = process.argv.includes("--all");
const onlyId = process.argv[process.argv.indexOf("--id") + 1];
const wantId = process.argv.includes("--id") ? onlyId : null;

const [clients, partners, facts] = await Promise.all([
  db.from("clients").select("id, company_name, status"),
  db.from("partners").select("id, company_name, status"),
  db.from("dossier_facts").select("company_id, kind, fetched_at, source").eq("kind", "public").neq("source", "manual"),
]);
for (const res of [clients, partners, facts]) if (res.error) throw new Error(res.error.message);

const fetched = new Map<string, { kind: "public"; fetched_at: string }[]>();
for (const f of facts.data!) fetched.set(f.company_id, [...(fetched.get(f.company_id) ?? []), f]);

const queue: [CompanyType, { id: string; company_name: string; status: string }][] = [
  ...clients.data!.filter((c) => c.status !== "closed").map((c) => ["client", c] as [CompanyType, typeof c]),
  // Rejected applicants are never matched, so don't spend lookups on them.
  ...partners.data!.filter((p) => p.status !== "rejected").map((p) => ["partner", p] as [CompanyType, typeof p]),
].filter(([, c]) => (wantId ? c.id === wantId : all || isStale(fetched.get(c.id) ?? [], STALE_AFTER_DAYS)));

console.log(`Refreshing ${queue.length} ${queue.length === 1 ? "dossier" : "dossiers"}…`);
for (const [type, company] of queue) {
  try {
    const { website, results } = await refreshCompany(db, type, company.id);
    const summary = results.map((r) => `${r.source} ${r.ok ? r.count : `✗ ${r.error}`}`).join(" · ");
    console.log(`  ${type} ${company.company_name}${website ? ` (${website})` : ""}: ${summary}`);
  } catch (error) {
    console.log(`  ${type} ${company.company_name}: failed (${(error as Error).message})`);
  }
}

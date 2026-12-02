// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { getPrivateContext, MAX_PRIVATE_FACTS_PER_COMPANY } from "./private-context.ts";
import { baseTables, CLIENT, fakeDb, HARBOR, LAKESIDE, OTHER_CLIENT, OTHER_PARTNER, privateNote, SECRET } from "./test-support.ts";

const texts = (rows: { fact: string }[]) => rows.map((r) => r.fact);

test("each company gets its own private notes", async () => {
  const tables = baseTables();
  const ctx = await getPrivateContext(fakeDb(tables).db, { clientId: CLIENT, partnerIds: [HARBOR, LAKESIDE] });
  assert.deepEqual(texts(ctx.client), [SECRET.client]);
  assert.deepEqual(texts(ctx.partners.get(HARBOR)!), [SECRET.harbor]);
  assert.deepEqual(texts(ctx.partners.get(LAKESIDE)!), [SECRET.lakeside]);
});

test("rows keep their dossier_facts id for evidence links", async () => {
  const tables = baseTables();
  const ctx = await getPrivateContext(fakeDb(tables).db, { clientId: CLIENT, partnerIds: [HARBOR] });
  const stored = tables.dossier_facts.find((f) => f.fact === SECRET.harbor)!;
  assert.equal(ctx.partners.get(HARBOR)![0].id, stored.id);
});

test("unrelated companies' notes and public facts are excluded", async () => {
  const ctx = await getPrivateContext(fakeDb(baseTables()).db, { clientId: CLIENT, partnerIds: [HARBOR, LAKESIDE] });
  const everything = JSON.stringify([ctx.client, [...ctx.partners.values()]]);
  for (const s of [SECRET.otherClient, SECRET.otherPartner, "Lead program", "Runs rodent"]) assert.ok(!everything.includes(s), s);
  assert.ok(!ctx.partners.has(OTHER_PARTNER));
});

test("queries are scoped by company and kind = private, and request no more columns than needed", async () => {
  const { db, log } = fakeDb(baseTables());
  await getPrivateContext(db, { clientId: CLIENT, partnerIds: [HARBOR] });
  assert.equal(log.factQueries.length, 2);
  for (const q of log.factQueries) assert.ok(q.eq.some(([c, v]) => c === "kind" && v === "private"));
  assert.ok(log.factQueries.some((q) => q.eq.some(([c, v]) => c === "company_id" && v === CLIENT)));
  assert.ok(log.factQueries.some((q) => q.in.length === 0 && q.eq.some(([c, v]) => c === "company_id" && v === HARBOR)));
});

test("still filters if the database returns more than was asked for", async () => {
  const tables = baseTables();
  const ctx = await getPrivateContext(fakeDb(tables, { leakyFacts: true }).db, { clientId: CLIENT, partnerIds: [HARBOR] });
  const everything = JSON.stringify([ctx.client, [...ctx.partners.values()]]);
  assert.deepEqual(texts(ctx.client), [SECRET.client]);
  assert.deepEqual(texts(ctx.partners.get(HARBOR)!), [SECRET.harbor]);
  for (const s of [SECRET.otherClient, SECRET.otherPartner, SECRET.lakeside, "Lead program"]) assert.ok(!everything.includes(s), s);
});

test("no private notes gives empty lists, not an error", async () => {
  const tables = baseTables();
  tables.dossier_facts = tables.dossier_facts.filter((f) => f.kind === "public");
  const ctx = await getPrivateContext(fakeDb(tables).db, { clientId: CLIENT, partnerIds: [HARBOR, LAKESIDE] });
  assert.deepEqual(ctx.client, []);
  assert.deepEqual(ctx.partners.get(HARBOR), []);
  assert.deepEqual(ctx.partners.get(LAKESIDE), []);
});

test("a database without the dossier_facts table gives empty context; other errors are thrown without details", async () => {
  const missing = await getPrivateContext(fakeDb(baseTables(), { factsError: { code: "PGRST205" } }).db, { clientId: CLIENT, partnerIds: [HARBOR] });
  assert.deepEqual(missing.client, []);
  await assert.rejects(getPrivateContext(fakeDb(baseTables(), { factsError: { code: "XX000" } }).db, { clientId: CLIENT, partnerIds: [] }), /Couldn't read private context \(XX000\)/);
});

test("blank notes are dropped and a very long list keeps the newest", async () => {
  const tables = baseTables();
  tables.dossier_facts = [privateNote("client", OTHER_CLIENT, "   ")];
  tables.dossier_facts.push(privateNote("client", CLIENT, "   "));
  for (let i = 0; i < MAX_PRIVATE_FACTS_PER_COMPANY + 5; i++) {
    tables.dossier_facts.push(privateNote("client", CLIENT, `note ${i}`, { created_at: `2026-02-01T00:00:${String(i).padStart(2, "0")}Z` }));
  }
  const ctx = await getPrivateContext(fakeDb(tables).db, { clientId: CLIENT, partnerIds: [] });
  assert.equal(ctx.client.length, MAX_PRIVATE_FACTS_PER_COMPANY);
  assert.equal(ctx.client.at(-1)!.fact, `note ${MAX_PRIVATE_FACTS_PER_COMPANY + 4}`);
  assert.ok(!texts(ctx.client).includes("   "));
});

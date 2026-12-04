// Run with: npm test
// Runs the real migration and save_match_run against a throwaway local PostgreSQL cluster created in
// a temp folder (never Supabase). Skipped when PostgreSQL isn't installed; set PG_BIN to its bin folder.
//
// Two databases are built: "fresh" (the migrations only) and "shared" (the matches columns added by
// hand first, as nullable jsonb with no default, like the shared Supabase project).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const migrations = join(import.meta.dirname, "../../../../supabase/migrations");
const CORE = readFileSync(join(migrations, "20261026120000_core_tables.sql"), "utf8");
const SCORING = readFileSync(join(migrations, "20261128120000_match_scoring_fields.sql"), "utf8");

const bin = [process.env.PG_BIN, "/Applications/Postgres.app/Contents/Versions/latest/bin", "/opt/homebrew/opt/postgresql@17/bin", "/usr/local/bin"]
  .filter((p): p is string => Boolean(p))
  .find((p) => existsSync(join(p, "initdb")) && existsSync(join(p, "pg_ctl")));

const root = bin ? mkdtempSync(join(tmpdir(), "matchbio-pg-")) : "";
const data = join(root, "data");
const socket = root;

function run(cmd: string, args: string[], input?: string) {
  return spawnSync(join(bin!, cmd), args, { input, encoding: "utf8", env: { ...process.env, PGOPTIONS: "-c client_min_messages=warning" } });
}
function sql(db: string, text: string) {
  const r = run("psql", ["-X", "-q", "-h", socket, "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-At", "-f", "-"], text);
  return { ok: r.status === 0, out: r.stdout.trim(), err: r.stderr };
}

const ID = {
  client: "00000000-0000-4000-8000-0000000000c1",
  a: "00000000-0000-4000-8000-0000000000a1",
  b: "00000000-0000-4000-8000-0000000000a2",
  missing: "00000000-0000-4000-8000-0000000000ff",
};

function stopCluster() {
  if (!bin) return;
  run("pg_ctl", ["-D", data, "-m", "immediate", "stop"]);
  rmSync(root, { recursive: true, force: true });
}

if (bin) {
  try {
  run("initdb", ["-D", data, "-A", "trust", "-U", "postgres", "--no-sync"]);
  const start = run("pg_ctl", ["-D", data, "-o", `-c listen_addresses='' -c unix_socket_directories='${socket}' -c fsync=off`, "-l", join(root, "log"), "-w", "start"]);
  assert.equal(start.status, 0, start.stderr);
  for (const role of ["service_role bypassrls", "anon", "authenticated"]) {
    const r = run("psql", ["-X", "-q", "-h", socket, "-U", "postgres", "-d", "postgres", "-c", `create role ${role} nologin`]);
    assert.equal(r.status, 0, r.stderr);
  }
  for (const db of ["fresh", "shared"]) {
    assert.equal(run("createdb", ["-h", socket, "-U", "postgres", db]).status, 0);
    // Supabase gives service_role full access to public tables; mirror that.
    const setup = [
      CORE,
      db === "shared"
        ? "alter table public.matches add column criterion_scores jsonb, add column evidence jsonb, add column risks jsonb, add column questions jsonb;"
        : "",
      SCORING,
      "grant usage on schema public to service_role, anon, authenticated; grant all on all tables in schema public to service_role;",
      `insert into public.clients (id, company_name, contact_name, email) values ('${ID.client}', 'Acme (synthetic)', 'A', 'a@example.test');`,
      `insert into public.partners (id, company_name, contact_name, email) values ('${ID.a}', 'Harbor (synthetic)', 'H', 'h@example.test'), ('${ID.b}', 'Lakeside (synthetic)', 'L', 'l@example.test');`,
    ].join("\n");
    const r = sql(db, setup);
    assert.ok(r.ok, r.err);
  }
  } catch (error) {
    stopCluster();
    throw error;
  }
}
after(stopCluster);

const opts = { skip: bin ? false : "PostgreSQL not found (set PG_BIN)" };

const match = (partner: string, extra: Record<string, unknown> = {}) => ({
  partner_id: partner,
  fit_score: 71,
  match_rationale: "Fits the work.",
  criterion_scores: { capability: { score: 8, reason: "Does GLP tox." }, budget: { score: null, reason: "No budget given." } },
  evidence: [{ criterion: "capability", ref: "P1-1", fact_id: "10000000-0000-4000-8000-000000000001", kind: "public" }],
  risks: [{ risk: "Limited capacity", evidence: [] }],
  questions: ["Can the start date move?"],
  ...extra,
});
const call = (matches: unknown, as = "service_role") =>
  `set role ${as}; select public.save_match_run('${ID.client}', 'Prefers a US team', 'claude-test-model', 'fit-score@test', $j$${JSON.stringify(matches)}$j$::jsonb);`;
const counts = (db: string) => sql(db, "select (select count(*) from public.match_runs) || ',' || (select count(*) from public.matches)").out;

for (const db of ["fresh", "shared"]) {
  test(`[${db}] the four scoring columns are nullable jsonb with no default`, opts, () => {
    const r = sql(db, "select column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default, '-') from information_schema.columns where table_name = 'matches' and column_name in ('criterion_scores','evidence','risks','questions') order by 1");
    assert.deepEqual(r.out.split("\n"), ["criterion_scores:jsonb:YES:-", "evidence:jsonb:YES:-", "questions:jsonb:YES:-", "risks:jsonb:YES:-"]);
  });

  test(`[${db}] re-running the migration changes nothing and succeeds`, opts, () => {
    assert.ok(sql(db, SCORING).ok);
  });

  test(`[${db}] a valid payload saves one run and all its matches in one go`, opts, () => {
    const before = counts(db);
    const r = sql(db, call([match(ID.a), match(ID.b, { criterion_scores: null, evidence: null, risks: null, questions: null })]));
    assert.ok(r.ok, r.err);
    assert.match(r.out, /[0-9a-f-]{36}$/);
    const [runs, matches] = counts(db).split(",").map(Number);
    const [runsBefore, matchesBefore] = before.split(",").map(Number);
    assert.equal(runs - runsBefore, 1);
    assert.equal(matches - matchesBefore, 2);

    const row = sql(db, `select r.model, r.prompt_version, r.extra_context, m.status, m.fit_score, m.criterion_scores->'capability'->>'score', m.criterion_scores->'budget'->'score', m.evidence->0->>'kind', m.questions->>0 from public.matches m join public.match_runs r on r.id = m.run_id where m.partner_id = '${ID.a}' order by m.created_at desc limit 1`);
    assert.equal(row.out, "claude-test-model|fit-score@test|Prefers a US team|suggested|71|8|null|public|Can the start date move?");
    // Missing JSON becomes empty values, not nulls, for rows written by scoring.
    const empty = sql(db, `select criterion_scores::text || evidence::text || risks::text || questions::text from public.matches where partner_id = '${ID.b}' order by created_at desc limit 1`);
    assert.equal(empty.out, "{}[][][]");
  });

  test(`[${db}] a failure part-way rolls back the run and every match`, opts, () => {
    const before = counts(db);
    // The second partner doesn't exist, so the foreign key fails after the run and first match were inserted.
    const fk = sql(db, call([match(ID.a), match(ID.missing)]));
    assert.equal(fk.ok, false);
    assert.match(fk.err, /foreign key|violates/);
    // Same for malformed rows.
    for (const bad of [[match(ID.a), match("not-a-uuid")], [match(ID.a), { fit_score: 5 }], [], {}]) {
      assert.equal(sql(db, call(bad)).ok, false, JSON.stringify(bad));
    }
    assert.equal(counts(db), before);
  });

  test(`[${db}] only the service role can run it`, opts, () => {
    const before = counts(db);
    for (const role of ["anon", "authenticated"]) {
      const r = sql(db, call([match(ID.a)], role));
      assert.equal(r.ok, false, role);
      assert.match(r.err, /permission denied/, role);
    }
    assert.equal(counts(db), before);
    assert.ok(sql(db, call([match(ID.a)], "service_role")).ok);
  });
}

test("the function pins search_path", opts, () => {
  const r = sql("fresh", "select proconfig::text from pg_proc where proname = 'save_match_run'");
  assert.match(r.out, /search_path=public/);
});

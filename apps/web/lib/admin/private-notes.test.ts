import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addPrivateNoteSchema,
  deletePrivateNoteSchema,
  missingDossierTable,
  privateNoteWrite,
  updatePrivateNoteSchema,
} from "./private-notes.ts";

const companyId = "00000000-5eed-4000-8000-000000000105";
const noteId = "00000000-5eed-4000-8000-000000000201";

test("a private note is stored as a private note, not a public manual fact", () => {
  assert.deepEqual(privateNoteWrite("  Ask about the CMC timeline.  "), {
    kind: "private",
    source: "note",
    category: "note",
    fact: "  Ask about the CMC timeline.  ",
    source_url: null,
    data: {},
    edited: true,
  });
});

test("note text is required, trimmed, and capped at 2000 characters", () => {
  assert.equal(addPrivateNoteSchema.parse({ company_type: "client", company_id: companyId, fact: "  Hello  " }).fact, "Hello");
  assert.equal(addPrivateNoteSchema.safeParse({ company_type: "partner", company_id: companyId, fact: "   " }).success, false);
  assert.equal(addPrivateNoteSchema.safeParse({ company_type: "client", company_id: companyId, fact: "x".repeat(2001) }).success, false);
  assert.equal(addPrivateNoteSchema.safeParse({ company_type: "vendor", company_id: companyId, fact: "Hello" }).success, false);
});

test("edit and delete stay tied to one company and one note", () => {
  assert.equal(updatePrivateNoteSchema.safeParse({ company_type: "client", company_id: companyId, id: noteId, fact: "Updated" }).success, true);
  assert.equal(updatePrivateNoteSchema.safeParse({ company_type: "client", company_id: "nope", id: noteId, fact: "Updated" }).success, false);
  assert.equal(deletePrivateNoteSchema.safeParse({ company_type: "partner", company_id: companyId, id: noteId }).success, true);
});

test("a missing dossier table is recognized", () => {
  assert.equal(missingDossierTable({ code: "42P01" }), true);
  assert.equal(missingDossierTable({ code: "PGRST205" }), true);
  assert.equal(missingDossierTable({ code: "23503" }), false);
  assert.equal(missingDossierTable(null), false);
});

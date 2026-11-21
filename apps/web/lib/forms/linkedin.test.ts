// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeLinkedInUrl } from "./linkedin.ts";

test("accepts profile and company URLs and standardizes them", () => {
  assert.equal(normalizeLinkedInUrl("https://www.linkedin.com/in/jane-doe/"), "https://www.linkedin.com/in/jane-doe");
  assert.equal(normalizeLinkedInUrl("linkedin.com/in/jane-doe"), "https://linkedin.com/in/jane-doe");
  assert.equal(normalizeLinkedInUrl("  http://linkedin.com/company/acme-bio  "), "https://linkedin.com/company/acme-bio");
  assert.equal(normalizeLinkedInUrl("https://uk.linkedin.com/in/jane?trk=abc#top"), "https://uk.linkedin.com/in/jane");
  assert.equal(normalizeLinkedInUrl("HTTPS://WWW.LINKEDIN.COM/in/Jane"), "https://www.linkedin.com/in/Jane");
});

test("rejects other sites and lookalike domains", () => {
  for (const bad of [
    "https://example.com/in/jane",
    "https://linkedin.com.evil.com/in/jane",
    "https://notlinkedin.com/in/jane",
    "https://evil.com/?u=linkedin.com/in/jane",
    "https://user:pass@linkedin.com/in/jane",
    "https://linkedin.com:8080/in/jane",
  ]) {
    assert.equal(normalizeLinkedInUrl(bad), null, bad);
  }
});

test("rejects non-web links, the bare homepage and junk", () => {
  for (const bad of ["javascript:alert(1)", "ftp://linkedin.com/in/jane", "linkedin.com", "https://www.linkedin.com/", "jane doe", "", "   "]) {
    assert.equal(normalizeLinkedInUrl(bad), null, bad);
  }
  assert.equal(normalizeLinkedInUrl(`https://linkedin.com/in/${"a".repeat(300)}`), null);
});

// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { missingSetup } from "./connection.ts";
import { decryptToken, encryptToken, hasTokenSecret } from "./crypto.ts";
import { authorizationUrl, emailFromIdToken, encodeHeader, GmailError, googleCredentials, rawMessage, saveDraft } from "./gmail.ts";
import { introRecipients, introSubject } from "./intro-format.ts";

const SECRET = "test-secret-that-is-at-least-32-characters-long";

function decode(raw: string) {
  const message = Buffer.from(raw, "base64url").toString("utf8");
  const [head, body] = message.split("\r\n\r\n");
  return { head, body: Buffer.from(body.replace(/\r\n/g, ""), "base64").toString("utf8") };
}

test("builds a plain-text email Gmail can send", () => {
  const { head, body } = decode(
    rawMessage({ from: "intros@gen2x.example", to: ['"Ana Ruiz" <ana@helix.example>', "ops@cro.example"], subject: "Introduction: Helix and Acme", body: "Hi both,\nMeet each other." }),
  );
  assert.match(head, /^From: intros@gen2x\.example\r\nTo: "Ana Ruiz" <ana@helix\.example>, ops@cro\.example\r\nSubject: Introduction: Helix and Acme\r\n/);
  assert.match(head, /Content-Type: text\/plain; charset="UTF-8"/);
  assert.equal(body, "Hi both,\r\nMeet each other.");
});

test("line breaks in a header value can't add headers", () => {
  const { head } = decode(rawMessage({ from: "a@b.example", to: ["c@d.example"], subject: "Hi\r\nBcc: evil@x.example", body: "x" }));
  assert.ok(!/\r\nBcc:/.test(head));
  assert.match(head, /Subject: Hi Bcc: evil@x\.example/);
});

test("encodes non-ASCII subjects", () => {
  assert.equal(encodeHeader("Plain"), "Plain");
  assert.equal(encodeHeader("Café – intro"), `=?UTF-8?B?${Buffer.from("Café – intro").toString("base64")}?=`);
});

test("reads the connected address from Google's ID token", () => {
  const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
  assert.equal(emailFromIdToken(token({ email: "Steph@Gen2X.example", email_verified: true })), "steph@gen2x.example");
  assert.equal(emailFromIdToken(token({ email: "x@y.example", email_verified: false })), null);
  assert.equal(emailFromIdToken("garbage"), null);
  assert.equal(emailFromIdToken(undefined), null);
});

test("the consent URL asks for offline access to compose only", () => {
  const url = new URL(authorizationUrl({ clientId: "id", clientSecret: "s" }, "http://localhost:3000/admin/settings/gmail/callback", "st"));
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("scope"), "openid email https://www.googleapis.com/auth/gmail.compose");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("prompt"), "consent");
  assert.equal(url.searchParams.get("state"), "st");
});

test("encrypts the stored token and rejects tampering or a different secret", () => {
  const stored = encryptToken("1//refresh-token", SECRET);
  assert.ok(!stored.includes("refresh-token"));
  assert.equal(decryptToken(stored, SECRET), "1//refresh-token");
  assert.throws(() => decryptToken(stored, `${SECRET}x`));
  const parts = stored.split(".");
  parts[3] = Buffer.from("tampered").toString("base64url");
  assert.throws(() => decryptToken(parts.join("."), SECRET));
  assert.throws(() => encryptToken("x", "short"), /EMAIL_TOKEN_SECRET/);
});

test("says what's missing before Gmail can be connected", () => {
  assert.deepEqual(missingSetup({}), ["GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET", "EMAIL_TOKEN_SECRET"]);
  assert.deepEqual(missingSetup({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b", EMAIL_TOKEN_SECRET: SECRET }), []);
  assert.equal(googleCredentials({ GOOGLE_CLIENT_ID: "a" }), null);
  assert.equal(hasTokenSecret({ EMAIL_TOKEN_SECRET: SECRET }), true);
});

test("an intro goes to both contacts, and only when both have a valid address", () => {
  const client = { company_name: "Helix", contact_name: "Ana Ruiz", email: "ana@helix.example" };
  const partner = { company_name: "Acme CRO", contact_name: null, email: "ops@acme.example" };
  assert.deepEqual(introRecipients(client, partner), ['"Ana Ruiz" <ana@helix.example>', "ops@acme.example"]);
  assert.equal(introRecipients(client, { ...partner, email: null }), null);
  assert.equal(introRecipients(client, { ...partner, email: "not an email" }), null);
  assert.deepEqual(introRecipients({ ...client, contact_name: 'Ana "<x>"' }, partner)?.[0], '"Ana x" <ana@helix.example>');
  assert.equal(introSubject("Helix", "Acme CRO"), "Introduction: Helix and Acme CRO");
});

test("updates the intro's draft, and starts a new one if it was deleted in Gmail", async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    calls.push(`${init.method} ${url.replace("https://gmail.googleapis.com/gmail/v1/users/me", "")}`);
    if (init.method === "PUT") return Response.json({ error: { message: "Requested entity was not found." } }, { status: 404 });
    return Response.json({ id: "d2", message: { id: "m2", threadId: "t2" } });
  });
  const email = { from: "a@b.example", to: ["c@d.example"], subject: "s", body: "b" };
  const draft = await saveDraft("token", email, "d1");
  assert.equal(draft.id, "d2");
  assert.deepEqual(calls, ["PUT /drafts/d1", "POST /drafts"]);
});

test("other Gmail errors aren't hidden", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: { message: "Insufficient Permission" } }, { status: 403 }));
  await assert.rejects(saveDraft("token", { from: "a@b.example", to: ["c@d.example"], subject: "s", body: "b" }, "d1"), (e: unknown) => e instanceof GmailError && e.status === 403);
});

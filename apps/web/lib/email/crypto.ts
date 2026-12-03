// Encrypt the Gmail refresh token before it's stored, so a database dump or a leaked service key
// alone can't send email as Gen2X. The key comes from EMAIL_TOKEN_SECRET, which lives only in the
// server's environment.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

function key(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("Set EMAIL_TOKEN_SECRET (at least 32 characters) to connect an email inbox.");
  return createHash("sha256").update(secret).digest();
}

export function hasTokenSecret(env: Record<string, string | undefined> = process.env) {
  return (env.EMAIL_TOKEN_SECRET?.length ?? 0) >= 32;
}

/** AES-256-GCM. Stored as "v1.<iv>.<tag>.<ciphertext>", each part base64url. */
export function encryptToken(plain: string, secret = process.env.EMAIL_TOKEN_SECRET) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decryptToken(stored: string, secret = process.env.EMAIL_TOKEN_SECRET) {
  const [version, iv, tag, data] = stored.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Stored token is in an unknown format.");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

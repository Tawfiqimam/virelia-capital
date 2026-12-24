import "server-only";
import crypto from "node:crypto";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [, salt, hash] = (stored || "").split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}
export const newToken = () => crypto.randomBytes(32).toString("hex");
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

function appKey(): Buffer {
  const secret = process.env.APP_SECRET || "";
  if (!secret) throw new Error("APP_SECRET is not configured on the server.");
  return crypto.createHash("sha256").update(secret).digest();
}
/** AES-256-GCM encryption for the OxaPay merchant key at rest. */
export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", appKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(":");
}
export function decryptSecret(stored: string): string {
  if (!stored) return "";
  const [, iv, tag, data] = stored.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", appKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

/** OxaPay webhook signature: hex HMAC-SHA512 of the RAW body, keyed with the merchant API key. */
export function oxapayHmac(rawBody: string, merchantKey: string): string {
  return crypto.createHmac("sha512", merchantKey).update(rawBody).digest("hex");
}
export function verifyOxapayHmac(rawBody: string, merchantKey: string, headerValue: string): boolean {
  if (!merchantKey || !headerValue) return false;
  const expected = Buffer.from(oxapayHmac(rawBody, merchantKey), "utf8");
  const given = Buffer.from(headerValue.trim().toLowerCase(), "utf8");
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(secret: string): Buffer {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of secret.toUpperCase().replace(/[^A-Z2-7]/g, "")) {
    value = (value << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function totpCode(secret: string, atMs = Date.now()): string {
  const counter = Math.floor(atMs / 30000);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hash = crypto.createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const offset = hash[hash.length - 1] & 15;
  const code = ((hash[offset] & 127) << 24) | (hash[offset + 1] << 16) | (hash[offset + 2] << 8) | hash[offset + 3];
  return String(code % 1000000).padStart(6, "0");
}
export function verifyTotp(secret: string, code: string): boolean {
  const clean = (code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean) || !secret) return false;
  return [0, -30000, 30000].some((shift) => {
    const expected = Buffer.from(totpCode(secret, Date.now() + shift));
    const given = Buffer.from(clean);
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
  });
}
export function strongPassword(password: string): boolean {
  return password.length >= 10 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

/** Six digit email verification code from a cryptographic random source. */
export function newOtpCode(): string {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}
/**
 * Keyed hash for an email code. The plain code is never stored. Purpose and
 * account identity are bound into the hash so a code cannot move between uses.
 */
export function hashOtp(code: string, purpose: string, identity: string): string {
  return crypto.createHmac("sha256", appKey())
    .update(`${purpose}:${identity.toLowerCase()}:${String(code).trim()}`)
    .digest("hex");
}

import "server-only";
import crypto from "node:crypto";
import { audit, notify, nowIso, type State } from "./core";
import { hashPassword, strongPassword } from "./security";

/**
 * One time owner password recovery, issued 2026-12-29 because the owner
 * forgot the admin password and email reset is not configured.
 * Only the hash of the recovery code lives here. The plain code was given
 * to the owner privately and is never stored, logged or shown on the site.
 * Remove this module and its route action after the owner resets.
 */
export const OWNER_RECOVERY = {
  codeHash: "1f8ba74b0a85eaac025f27030566f4185995a244a0a1cc7d1c04f59d042dfeb3",
  expiresAt: "2026-12-29T23:31:19.799Z",
  maxAttempts: 5,
  lockMinutes: 15,
};

export function recoveryCodeMatches(code: string, codeHash = OWNER_RECOVERY.codeHash): boolean {
  const normalized = String(code || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (!normalized) return false;
  const candidate = crypto.createHash("sha256").update(normalized).digest();
  const expected = Buffer.from(codeHash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

export type OwnerRecoveryResult =
  | { ok: true }
  | { ok: false; error: string; status: number };

/**
 * Apply the one time recovery inside an updateState mutator.
 * Mutates state only on success, except for the failed attempt counter
 * and lock, which are recorded so guessing stays limited across requests.
 */
export function applyOwnerRecovery(
  state: State,
  input: { code: string; email: string; newPassword: string; confirmPassword: string },
  now = new Date(),
  config: typeof OWNER_RECOVERY = OWNER_RECOVERY,
): OwnerRecoveryResult {
  const rec = state.ownerRecovery;
  if (rec.usedAt) {
    return { ok: false, status: 410, error: "This recovery code has already been used. Please sign in with your new password." };
  }
  if (now.getTime() > new Date(config.expiresAt).getTime()) {
    return { ok: false, status: 410, error: "This recovery code has expired. Please ask for a new recovery code." };
  }
  if (rec.lockedUntil && new Date(rec.lockedUntil).getTime() > now.getTime()) {
    return { ok: false, status: 429, error: "Too many wrong recovery attempts. Please wait a short time and try again." };
  }
  const email = String(input.email || "").trim().toLowerCase();
  const owner = state.users.find((u) => u.role === "admin");
  const fail = (error: string, status = 401): OwnerRecoveryResult => {
    rec.attempts += 1;
    if (rec.attempts >= config.maxAttempts) {
      rec.lockedUntil = new Date(now.getTime() + config.lockMinutes * 60e3).toISOString();
      rec.attempts = 0;
    }
    return { ok: false, status, error };
  };
  if (!owner) return { ok: false, status: 400, error: "Owner account setup is not complete yet." };
  if (!recoveryCodeMatches(input.code, config.codeHash)) return fail("Recovery code is incorrect. Please check the code and try again.");
  if (email !== owner.email.toLowerCase()) return fail("Account email does not match the owner account.");
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, status: 400, error: "New password and confirmation do not match." };
  }
  if (!strongPassword(input.newPassword)) {
    return { ok: false, status: 400, error: "New password must be at least 10 characters and include letters and numbers." };
  }
  owner.passHash = hashPassword(input.newPassword);
  state.sessions = state.sessions.filter((s) => s.userId !== owner.id);
  state.trustedDevices = (state.trustedDevices || []).filter((d) => d.userId !== owner.id);
  rec.usedAt = nowIso();
  rec.attempts = 0;
  rec.lockedUntil = "";
  audit(state, owner.email, "owner_password_recovery", "Owner password reset with the one time recovery code. All owner sessions were signed out and the recovery code was burned.");
  notify(state, owner.id, "Password reset complete", "Your owner password was reset with the one time recovery code. All previous sessions were signed out.");
  return { ok: true };
}

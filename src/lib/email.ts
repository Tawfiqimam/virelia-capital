import "server-only";
import { decryptSecret } from "./security";
import type { State } from "./core";

/**
 * Transactional email through Resend. The owner pastes the Resend API key and
 * sender address in admin Settings. Environment values work as a fallback.
 * The key is stored encrypted and is never returned to the browser.
 */
export function emailConfig(state: State): { configured: boolean; from: string; key: string } {
  let key = "";
  if (state.settings.resendKeyEnc) {
    try { key = decryptSecret(state.settings.resendKeyEnc); } catch { key = ""; }
  }
  if (!key) key = process.env.RESEND_API_KEY || "";
  const from = state.settings.emailFrom || process.env.EMAIL_FROM || "";
  return { configured: Boolean(key && from), from, key };
}
export const EMAIL_PAUSED_MESSAGE =
  "Account opening is paused until email verification is configured. Please contact support.";

export async function sendEmail(
  state: State, input: { to: string; subject: string; text: string },
): Promise<void> {
  const config = emailConfig(state);
  if (!config.configured) throw new Error(EMAIL_PAUSED_MESSAGE);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: config.from, to: [input.to], subject: input.subject, text: input.text,
      html: brandedHtml(state.settings.siteName, input.text),
    }),
  });
  if (!res.ok) {
    throw new Error("The email could not be sent. Please check the email settings in the admin panel and try again.");
  }
}

export function otpEmail(siteName: string, code: string, purpose: "register" | "withdraw") {
  const action = purpose === "register" ? "open your account" : "confirm your withdrawal request";
  return {
    subject: `${siteName} verification code`,
    text: [
      `Your ${siteName} verification code is ${code}.`,
      `Enter this code to ${action}. The code expires in 10 minutes and can be used once.`,
      "If you did not ask for this code, ignore this email and keep your account password private.",
      `The ${siteName} team`,
    ].join("\n\n"),
  };
}

function brandedHtml(siteName: string, text: string): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const logo = base ? `<img src="${base}/images/icon-192.png" width="56" height="56" alt="${siteName}" style="border-radius:14px;display:block" />` : "";
  const body = text.split("\n\n").map((part) => `<p style="margin:0 0 16px;line-height:1.6">${part.replace(/</g, "&lt;")}</p>`).join("");
  return `<div style="background:#061224;padding:32px 16px;font-family:Arial,sans-serif;color:#e8f0f8">
    <div style="max-width:560px;margin:0 auto;background:#0b1c33;border:1px solid rgba(212,175,55,.45);border-radius:20px;padding:28px">
      <div style="display:flex;align-items:center;gap:14px;margin-bottom:22px">${logo}<span style="font-size:22px;font-weight:800;color:#ffffff">${siteName}</span></div>
      ${body}
    </div>
  </div>`;
}

import "server-only";
import { decryptSecret } from "./security";
import type { Payment, State } from "./core";

/**
 * OxaPay integration verified against the official documentation at
 * docs.oxapay.com on 23 December 2026.
 * White label: POST https://api.oxapay.com/v1/payment/white-label
 * Hosted invoice: POST https://api.oxapay.com/v1/payment/invoice
 * Payment information: GET https://api.oxapay.com/v1/payment/{track_id}
 * All calls send the merchant_api_key header. Responses wrap fields in data.
 */

export function oxapayKey(state: State): string {
  if (!state.settings.oxapayKeyEnc) return "";
  try { return decryptSecret(state.settings.oxapayKeyEnc); } catch { return ""; }
}
export function siteUrl(req: Request): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (env) return env.replace(/\/$/, "");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost:3000";
  const proto = req.headers.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
function unwrap(data: Record<string, unknown>): Record<string, unknown> {
  return (data.data && typeof data.data === "object" ? data.data : data) as Record<string, unknown>;
}
function errorMessage(data: Record<string, unknown>, status: number): string {
  const err = data.error as { message?: string } | undefined;
  return `OxaPay request failed (${status}). ${err?.message || String(data.message || "Check the merchant API key and payment settings.")}`;
}
const lifetime = (state: State) =>
  Math.max(15, Math.min(2880, state.settings.paymentLifetimeMinutes || 60));

export interface WhiteLabelResult {
  trackId: string; address: string; payAmount: string; payCurrency: string;
  network: string; expiresAt: string;
}
export async function createOxapayWhiteLabel(
  state: State, payment: Payment, req: Request, description: string, email: string,
): Promise<WhiteLabelResult> {
  const key = oxapayKey(state);
  if (!key) throw new Error("Payment gateway is not configured yet. The admin needs to add the OxaPay merchant API key in admin settings.");
  const base = siteUrl(req);
  const res = await fetch("https://api.oxapay.com/v1/payment/white-label", {
    method: "POST",
    headers: { "Content-Type": "application/json", merchant_api_key: key },
    body: JSON.stringify({
      pay_currency: "USDT",
      network: payment.network,
      amount: payment.amountCents / 100,
      currency: "USD",
      order_id: payment.id,
      callback_url: `${base}/api/oxapay/callback`,
      description,
      lifetime: lifetime(state),
      to_currency: "USDT",
      email,
    }),
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  const inner = unwrap(data);
  const address = String(inner.address ?? "");
  if (!res.ok || !address) throw new Error(errorMessage(data, res.status));
  const expiredAt = Number(inner.expired_at || 0);
  return {
    trackId: String(inner.track_id ?? ""),
    address,
    payAmount: String(inner.pay_amount ?? payment.amountCents / 100),
    payCurrency: String(inner.pay_currency ?? "USDT").toUpperCase(),
    network: payment.network,
    expiresAt: expiredAt ? new Date(expiredAt * 1000).toISOString()
      : new Date(Date.now() + lifetime(state) * 60000).toISOString(),
  };
}

export async function createOxapayInvoice(
  state: State, payment: Payment, req: Request, description: string, email: string,
): Promise<{ trackId: string; paymentUrl: string; expiresAt: string }> {
  const key = oxapayKey(state);
  if (!key) throw new Error("Payment gateway is not configured yet. The admin needs to add the OxaPay merchant API key in admin settings.");
  const base = siteUrl(req);
  const res = await fetch("https://api.oxapay.com/v1/payment/invoice", {
    method: "POST",
    headers: { "Content-Type": "application/json", merchant_api_key: key },
    body: JSON.stringify({
      amount: payment.amountCents / 100,
      currency: "USD",
      order_id: payment.id,
      callback_url: `${base}/api/oxapay/callback`,
      return_url: `${base}/app?payment=${payment.id}`,
      description,
      lifetime: lifetime(state),
      to_currency: "USDT",
      email,
      sandbox: state.settings.oxapaySandbox,
    }),
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  const inner = unwrap(data);
  const paymentUrl = String(inner.payment_url ?? inner.paymentUrl ?? inner.url ?? "");
  if (!res.ok || !paymentUrl) throw new Error(errorMessage(data, res.status));
  const expiredAt = Number(inner.expired_at || 0);
  return {
    trackId: String(inner.track_id ?? inner.trackId ?? ""),
    paymentUrl,
    expiresAt: expiredAt ? new Date(expiredAt * 1000).toISOString() : "",
  };
}

export interface OxapayStatusInfo { status: string; txHash: string; txDetails: string }
export async function fetchOxapayStatus(state: State, trackId: string): Promise<OxapayStatusInfo> {
  const key = oxapayKey(state);
  if (!key) throw new Error("Payment gateway is not configured yet.");
  if (!trackId) throw new Error("This payment has no OxaPay track ID yet.");
  const res = await fetch(`https://api.oxapay.com/v1/payment/${encodeURIComponent(trackId)}`, {
    headers: { merchant_api_key: key },
  });
  const data = await res.json().catch(() => ({})) as Record<string, unknown>;
  const inner = unwrap(data);
  if (!res.ok) throw new Error(errorMessage(data, res.status));
  const txs = Array.isArray(inner.txs) ? inner.txs as Record<string, unknown>[] : [];
  const tx = txs[txs.length - 1];
  return {
    status: String(inner.status ?? ""),
    txHash: tx ? String(tx.tx_hash ?? "") : "",
    txDetails: tx ? JSON.stringify(tx).slice(0, 1000) : "",
  };
}

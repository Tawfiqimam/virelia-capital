import { loadState, updateState } from "@/lib/store";
import { verifyOxapayHmac } from "@/lib/security";
import { oxapayKey } from "@/lib/oxapay";
import { applyPaidPayment, audit } from "@/lib/core";

export const dynamic = "force-dynamic";

/**
 * OxaPay webhook. Verifies HMAC-SHA512 of the RAW body keyed with the merchant
 * API key. "Paying" never credits; "Paid" credits + starts the investment,
 * idempotently. Always answers HTTP 200 with body exactly "ok" on success so
 * OxaPay stops retrying; retries of the same Paid event never double-credit.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const state = await loadState();
  const key = oxapayKey(state);
  const header = req.headers.get("hmac") || req.headers.get("x-hmac") || req.headers.get("HMAC") || "";
  if (!key || !verifyOxapayHmac(raw, key, header)) {
    return new Response("invalid signature", { status: 401 });
  }
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const inner = (body.data && typeof body.data === "object" ? body.data : body) as Record<string, unknown>;
  const orderId = String(inner.order_id ?? body.order_id ?? "");
  const trackId = String(inner.track_id ?? body.track_id ?? "");
  const status = String(inner.status ?? body.status ?? "");
  await updateState((s) => {
    const payment = s.payments.find((p) => p.id === orderId) ||
      (trackId ? s.payments.find((p) => p.trackId === trackId) : undefined);
    if (!payment) return;
    payment.rawStatus = status;
    const txs = Array.isArray(inner.txs) ? inner.txs as Record<string, unknown>[] : [];
    const tx = txs[txs.length - 1];
    if (tx) {
      if (tx.tx_hash) payment.txHash = String(tx.tx_hash);
      payment.txDetails = JSON.stringify(tx).slice(0, 1000);
      if (tx.address && !payment.address) payment.address = String(tx.address);
    }
    if (trackId && !payment.trackId) payment.trackId = trackId;
    if (/^paid$/i.test(status) && payment.status !== "paid") {
      const amountRaw = inner.amount ?? body.amount;
      const amountUsd = Number(amountRaw);
      const currency = String(inner.currency ?? body.currency ?? "USD").toUpperCase();
      const network = String(inner.network ?? body.network ?? "").toUpperCase();
      const orderMismatch = Boolean(orderId) && orderId !== payment.id;
      const amountMismatch = Number.isFinite(amountUsd) && amountUsd > 0 &&
        Math.round(amountUsd * 100) !== payment.amountCents;
      const currencyMismatch = currency !== "USD";
      const networkMismatch = Boolean(network) && Boolean(payment.network) &&
        network !== payment.network.toUpperCase();
      if (orderMismatch || amountMismatch || currencyMismatch || networkMismatch) {
        payment.reviewState = "needs_review";
        audit(s, "oxapay", "payment_mismatch",
          `Payment ${payment.id} held for admin review. Order, amount, currency or network did not match the server record.`);
        return;
      }
    }
    if (/^paid$/i.test(status)) applyPaidPayment(s, payment);
    else if (/paying/i.test(status) && payment.status === "pending") payment.status = "paying";
    else if (/fail|expired|cancel/i.test(status) && payment.status !== "paid") payment.status = "failed";
  });
  return new Response("ok", { status: 200, headers: { "Content-Type": "text/plain" } });
}

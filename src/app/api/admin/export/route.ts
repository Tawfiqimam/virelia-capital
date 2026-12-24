import { loadState } from "@/lib/store";
import { currentUser } from "@/lib/server";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  const state = await loadState();
  const { user } = await currentUser(state);
  if (!user || (user.role !== "admin" && user.role !== "subadmin")) return new Response("Admin access only.", { status: 403 });
  const type = new URL(req.url).searchParams.get("type") || "users";
  if (type === "backup") {
    const { oxapayKeyEnc: _key, resendKeyEnc: _emailKey, ...safeSettings } = state.settings; void _emailKey;
    void _key;
    return new Response(JSON.stringify({
      exportedAt: new Date().toISOString(), settings: safeSettings,
      projects: state.projects, stocks: state.stocks, faqs: state.faqs,
      announcements: state.announcements,
    }, null, 2), { headers: { "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="virelia-backup.json"' } });
  }
  let rows: unknown[][] = [];
  if (type === "investments") {
    rows = [["id", "user_email", "project", "amount_usd", "term_months", "target_return_pct", "start", "maturity", "status", "source"],
      ...state.investments.map((i) => [i.id, state.users.find((u) => u.id === i.userId)?.email, state.projects.find((p) => p.id === i.projectId)?.name,
        i.amountCents / 100, i.termMonths, i.targetReturnPct, i.startAt, i.maturityAt, i.status, i.source])];
  } else if (type === "payments") {
    rows = [["id", "user_email", "kind", "amount_usd", "status", "track_id", "sandbox", "created", "paid"],
      ...state.payments.map((p) => [p.id, state.users.find((u) => u.id === p.userId)?.email, p.kind, p.amountCents / 100, p.status, p.trackId, p.sandbox, p.createdAt, p.paidAt])];
  } else if (type === "commissions") {
    rows = [["id", "earner_email", "source_email", "investment_id", "level", "rate_pct", "amount_usd", "status", "created"],
      ...state.commissions.map((c) => [c.id, state.users.find((u) => u.id === c.earnerId)?.email,
        state.users.find((u) => u.id === c.sourceUserId)?.email, c.investmentId, c.level, c.ratePct,
        c.amountCents / 100, c.status, c.createdAt])];
  } else {
    rows = [["id", "name", "email", "role", "balance_usd", "kyc", "blocked", "country", "created"],
      ...state.users.map((u) => [u.id, u.name, u.email, u.role, u.balanceCents / 100, u.kycStatus, u.blocked, u.country, u.createdAt])];
  }
  const csv = rows.map((r) => r.map(esc).join(",")).join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="virelia-${type}.csv"` },
  });
}

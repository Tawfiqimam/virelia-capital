import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server";
import { cleanInviteText } from "@/lib/frontText";

export const dynamic = "force-dynamic";

export async function GET() {
  const { state, user } = await currentUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [
    [state.settings.siteName + " account statement"],
    ["Client", user.name, user.email],
    ["Generated", new Date().toISOString()],
    [],
    ["date", "type", "description", "amount_usd", "balance_after_usd"],
    ...state.ledger.filter((l) => l.userId === user.id).map((l) => [
      l.createdAt, l.type === "referral_commission" ? "partnership_commission" : l.type, cleanInviteText(l.note), (l.amountCents / 100).toFixed(2), (l.balanceAfterCents / 100).toFixed(2),
    ]),
  ];
  return new Response(rows.map((r) => r.map(esc).join(",")).join("\n"), {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="virelia-statement.csv"',
    },
  });
}

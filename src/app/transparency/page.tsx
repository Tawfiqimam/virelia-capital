import Link from "next/link";
import { loadState } from "@/lib/store";
import { publicView } from "@/lib/server";
import { BarChart } from "@/components/ui";
import { fmtUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function TransparencyPage() {
  const pub = publicView(await loadState());
  const st = pub.stats;
  const cards = [
    { label: "Total invested on platform", value: fmtUsd(st.totalInvestedCents) },
    { label: "Open share projects", value: String(st.activeProjects) },
    { label: "Published share projects", value: String(st.totalProjects) },
    { label: "Active investments", value: String(st.activeInvestments) },
    { label: "Settled investments", value: String(st.settledInvestments) },
    { label: "Withdrawals approved and paid", value: fmtUsd(st.payoutsApprovedCents) },
    { label: "Registered client accounts", value: String(st.registeredClients) },
    { label: "Market listings", value: String(pub.stocks.length) },
  ];
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <div className="eyebrow">Transparency</div>
          <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>Platform numbers from live records</h1>
          <p className="muted" style={{ maxWidth: 720 }}>
            Every figure on this page is calculated directly from the platform records at the moment you view it. Nothing is estimated for presentation.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="grid grid4">
            {cards.map((c) => (
              <div className="card" key={c.label}>
                <div className="bigstat">{c.value}</div>
                <p className="muted" style={{ marginBottom: 0 }}>{c.label}</p>
              </div>
            ))}
          </div>
          <div className="grid grid2" style={{ marginTop: 22, alignItems: "start" }}>
            <div className="card">
              <h3>Capital raised by project</h3>
              <BarChart items={pub.projects.map((p) => ({ label: p.name, value: p.raisedCents }))} />
              <p className="small muted">Calculated from confirmed investments recorded on the platform.</p>
            </div>
            <div className="card">
              <h3>How settlement works</h3>
              <p className="muted">
                When an investment reaches maturity it enters the settlement queue. Our team reviews the project result and approves the payout amount to the client balance.
                The client then requests withdrawal to a personal wallet and our team records the transaction reference after the transfer.
              </p>
              <p className="muted">
                Target returns are objectives for each term and are not guaranteed. The figures above show activity recorded so far and do not promise future results.
              </p>
              <div className="row">
                <Link href="/projects" className="btn">Explore Projects</Link>
                <Link href="/risk" className="btn light">Risk Disclosure</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

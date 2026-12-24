import Link from "next/link";
import { loadState } from "@/lib/store";
import { publicView } from "@/lib/server";

export const dynamic = "force-dynamic";

export default async function FaqPage() {
  const pub = publicView(await loadState());
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <div className="eyebrow">Support</div>
          <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>Frequently asked questions</h1>
          <p className="muted">Clear answers about accounts, transfers, terms, settlement and withdrawals.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap" style={{ maxWidth: 860 }}>
          {pub.faqs.map((f) => (
            <details className="faqitem" key={f.id}>
              <summary>{f.q}</summary>
              <p className="muted">{f.a}</p>
            </details>
          ))}
          <div className="card" style={{ marginTop: 22 }}>
            <h3>Still need help</h3>
            <p className="muted">Contact support at {pub.settings.supportEmail} and include the email address on your client account.</p>
            <Link href="/register" className="btn">Open Client Account</Link>
          </div>
        </div>
      </section>
    </>
  );
}

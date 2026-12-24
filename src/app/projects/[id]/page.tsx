import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser, publicView } from "@/lib/server";
import ProjectBuy from "@/components/ProjectBuy";
import { AreaChart } from "@/components/ui";
import { fmtDate, fmtUsd } from "@/lib/format";
import AskBox from "./AskBox";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { state, user } = await currentUser();
  const pub = publicView(state);
  const purchasedCents = user ? state.investments
    .filter((i) => i.userId === user.id && i.projectId === id && i.status !== "cancelled")
    .reduce((sum, i) => sum + i.amountCents, 0) : 0;
  const p = pub.projects.find((x) => x.id === id);
  if (!p) notFound();
  const updates = pub.updates.filter((u) => u.projectId === p.id);
  const questions = pub.questions.filter((q) => q.projectId === p.id);
  const pct = p.allocationCents > 0 ? Math.min(100, (p.raisedCents / p.allocationCents) * 100) : 0;
  const chartPoints = [1, 2, 3, 4, 5, 6].filter((t) => !p.enabledTerms?.length || p.enabledTerms.includes(t)).map((t) => 100 + (p.returnsByTerm[String(t)] || 0));
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <p className="small"><Link href="/projects">Share Projects</Link> / {p.ticker}</p>
          <h1 style={{ fontSize: "clamp(30px,4.6vw,48px)", marginBottom: 8 }}>{p.name}</h1>
          <p className="muted">{p.company} {p.sector} {p.country} {p.riskLevel} risk</p>
          <div className="row">
            <span className="badge">{p.status === "open" ? "Open for investment" : p.status}</span>
            <span className="badge goldb">{p.backers} backers</span>
            <span className="badge navyb">Minimum {fmtUsd(p.minCents)}</span>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid2" style={{ alignItems: "start" }}>
          <div>
            {p.image ? <img src={p.image} alt={p.name} style={{ width: "100%", height: 340, objectFit: "cover", borderRadius: 18, marginBottom: 22 }} /> : null}
            <div className="card">
              <h2 style={{ fontSize: 28 }}>About this project</h2>
              <p className="muted">{p.description}</p>
              <div className="terms">
                {[1, 2, 3, 4, 5, 6].filter((t) => !p.enabledTerms?.length || p.enabledTerms.includes(t)).map((t) => (
                  <div className="term" key={t}><b>{p.returnsByTerm[String(t)] || 0}%</b>{t} {t === 1 ? "month" : "months"} target return</div>
                ))}
              </div>
              <AreaChart points={chartPoints} height={190} label="Target value of 100 dollars across the available terms, based on the published target return for each term. Target returns are not guaranteed." />
              <div className="spread" style={{ marginTop: 18 }}>
                <span>Raised <b>{fmtUsd(p.raisedCents)}</b></span>
                <span>Allocation <b>{fmtUsd(p.allocationCents)}</b></span>
                <span><b>{pct.toFixed(1)}%</b> funded</span>
              </div>
              <div className="progress"><i style={{ width: `${pct}%` }} /></div>
              <p className="small muted">
                Your term begins on the day your investment is confirmed. At maturity your investment enters the settlement queue and our team reviews settlement of principal plus any approved return to your account balance.
              </p>
            </div>
            <div className="card" style={{ marginTop: 20 }}>
              <h3>Project updates</h3>
              {updates.length ? updates.map((u) => (
                <div key={u.id} style={{ borderBottom: "1px solid var(--line)", padding: "14px 0" }}>
                  <div className="spread"><b>{u.title}</b><span className="small muted">{fmtDate(u.createdAt)}</span></div>
                  <p className="muted">{u.body}</p>
                </div>
              )) : <p className="muted">Our team will publish progress updates for this project here as capital is deployed.</p>}
            </div>
            <div className="card" style={{ marginTop: 20 }}>
              <h3>Questions and answers</h3>
              {questions.length ? questions.map((q) => (
                <div key={q.id} style={{ borderBottom: "1px solid var(--line)", padding: "14px 0" }}>
                  <p style={{ marginBottom: 6 }}><b>{q.userName}</b> <span className="small muted">{fmtDate(q.createdAt)}</span></p>
                  <p className="muted">{q.question}</p>
                  <p><b>Answer.</b> {q.answer}</p>
                </div>
              )) : <p className="muted">No answered questions yet. Ask the first question below.</p>}
            </div>
            <div style={{ marginTop: 20 }}><AskBox projectId={p.id} /></div>
          </div>
          <div style={{ position: "sticky", top: 120 }}>
            {user && user.role === "client" ? (
              <ProjectBuy project={p} balanceCents={user.balanceCents} purchasedCents={purchasedCents}
                gatewayConfigured={pub.settings.gatewayConfigured}
                enableBep20={pub.settings.enableBep20} enableTrc20={pub.settings.enableTrc20} />
            ) : (
              <div className="card investinvite">
                <span className="badge">Minimum {fmtUsd(p.minCents)}</span>
                <h3 style={{ marginTop: 14 }}>Invest in {p.name}</h3>
                <p className="muted">Open your account or sign in to choose your amount and term, then confirm your investment through secure checkout inside your client panel.</p>
                <div className="row" style={{ marginTop: 16 }}>
                  <Link href="/register" className="btn gold">Open Account</Link>
                  <Link href="/login" className="btn ghost">Sign In</Link>
                </div>
                <p className="small muted" style={{ marginTop: 14 }}>Your balance, term countdown, settlement and commission records stay together in one premium panel.</p>
              </div>
            )}
            <div className="card" style={{ marginTop: 18 }}>
              <h3>Before you invest</h3>
              <p className="muted small">Target return is an objective for the chosen term. It is not guaranteed and capital is at risk. Settlement at maturity requires team review. Read the risk disclosure for the full picture.</p>
              <Link href="/risk" className="btn light small">Read Risk Disclosure</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

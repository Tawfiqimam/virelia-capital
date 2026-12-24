"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AreaChart, fmtUsd, type PublicProject } from "@/components/ui";

export default function CalculatorPage() {
  const [projects, setProjects] = useState<PublicProject[]>([]);
  const [projectId, setProjectId] = useState("");
  const [amount, setAmount] = useState("1000");
  const [termMonths, setTermMonths] = useState(3);
  useEffect(() => {
    fetch("/api/state?scope=public").then((r) => r.json()).then((d) => {
      const list = (d.projects || []).filter((p: PublicProject) => p.status === "open");
      setProjects(list); setProjectId(list[0]?.id || "");
    });
  }, []);
  const project = projects.find((p) => p.id === projectId);
  const amountCents = Math.max(0, Math.round(Number(amount || 0) * 100));
  const pct = project ? project.returnsByTerm[String(termMonths)] || 0 : 0;
  const expected = Math.round((amountCents * pct) / 100);
  const monthly = termMonths ? Math.floor(expected / termMonths) : 0;
  const points = Array.from({ length: termMonths + 1 }, (_, i) => (amountCents + Math.round((expected * i) / termMonths)) / 100);
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <div className="eyebrow">Investment Calculator</div>
          <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>See the target value before you invest</h1>
          <p className="muted">Choose a project, an amount and a term. The calculator uses the published target return for that term.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap grid grid2" style={{ alignItems: "start" }}>
          <div className="card">
            <div className="field">
              <label>Share project</label>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Amount in USD</label>
              <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
              {project ? <span className="small muted">Project minimum {fmtUsd(project.minCents)}. Maximum {fmtUsd(project.maxCents)}.</span> : null}
            </div>
            <div className="field">
              <label>Term</label>
              <div className="tabs" style={{ marginBottom: 0 }}>
                {[1, 2, 3, 4, 5, 6].filter((t) => !project?.enabledTerms?.length || project.enabledTerms.includes(t)).map((t) => (
                  <button key={t} className={termMonths === t ? "tab active" : "tab"} onClick={() => setTermMonths(t)}>
                    {t} {t === 1 ? "month" : "months"}
                  </button>
                ))}
              </div>
            </div>
            <div className="statgrid">
              <div className="statbox" style={{ background: "#f0f5fb" }}><b style={{ color: "var(--navy)" }}>{pct}%</b><span style={{ color: "var(--muted)" }}>Target return for term</span></div>
              <div className="statbox" style={{ background: "#f0f5fb" }}><b style={{ color: "var(--navy)" }}>{fmtUsd(amountCents + expected)}</b><span style={{ color: "var(--muted)" }}>Target value at maturity</span></div>
              <div className="statbox" style={{ background: "#f0f5fb" }}><b style={{ color: "var(--navy)" }}>{fmtUsd(expected)}</b><span style={{ color: "var(--muted)" }}>Expected return amount</span></div>
              <div className="statbox" style={{ background: "#f0f5fb" }}><b style={{ color: "var(--navy)" }}>{fmtUsd(monthly)}</b><span style={{ color: "var(--muted)" }}>Expected monthly share</span></div>
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              This is a target calculation only. Returns are not guaranteed, settlement requires admin approval at maturity and capital is at risk.
            </p>
            {project ? <Link href={`/projects/${project.id}`} className="btn gold">Invest in this project</Link> : null}
          </div>
          <div className="card">
            <h3>Growth path to target value</h3>
            <AreaChart points={points} height={230} label="Straight line view from your amount to the target value at maturity." />
            <h3 style={{ marginTop: 20 }}>Expected monthly breakdown</h3>
            <div className="tablewrap">
              <table style={{ minWidth: 0 }}>
                <thead><tr><th>Month</th><th>Expected return share</th><th>Running target value</th></tr></thead>
                <tbody>
                  {Array.from({ length: termMonths }, (_, i) => (
                    <tr key={i}>
                      <td>Month {i + 1}</td>
                      <td>{fmtUsd(i === termMonths - 1 ? expected - monthly * (termMonths - 1) : monthly)}</td>
                      <td>{fmtUsd(amountCents + Math.round((expected * (i + 1)) / termMonths))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

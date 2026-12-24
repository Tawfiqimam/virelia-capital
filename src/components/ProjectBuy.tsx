"use client";
import { useState } from "react";
import Link from "next/link";
import { api, fmtDate, fmtUsd, InvestBox, type PublicProject } from "@/components/ui";

export default function ProjectBuy({ project, balanceCents, gatewayConfigured, enableBep20, enableTrc20, purchasedCents }: {
  project: PublicProject; balanceCents: number; gatewayConfigured: boolean;
  enableBep20: boolean; enableTrc20: boolean; purchasedCents: number;
}) {
  const enabled = [1, 2, 3, 4, 5, 6].filter((t) => !project.enabledTerms?.length || project.enabledTerms.includes(t));
  const [amount, setAmount] = useState(String(Math.max(1000, project.minCents / 100)));
  const [termMonths, setTermMonths] = useState(enabled[0] || 1);
  const [stage, setStage] = useState<"form" | "confirm" | "success">("form");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showDirect, setShowDirect] = useState(false);
  const [balance, setBalance] = useState(balanceCents);
  const [maturityAt, setMaturityAt] = useState("");
  const amountCents = Math.round(Number(amount || 0) * 100);
  const pct = project.returnsByTerm[String(termMonths)] ?? 0;
  const target = amountCents + Math.round((amountCents * pct) / 100);
  const short = amountCents - balance;

  async function confirmBuy() {
    setBusy(true); setErr("");
    try {
      const d = await api("investBalance", { projectId: project.id, amountCents, termMonths });
      const maturity = new Date(); maturity.setMonth(maturity.getMonth() + termMonths);
      setMaturityAt(d.maturityAt || maturity.toISOString());
      setBalance((b) => b - amountCents);
      setStage("success");
    } catch (e) { setErr(e instanceof Error ? e.message : "Purchase could not complete."); }
    setBusy(false);
  }

  if (stage === "success") return (
    <div className="card investinvite buysuccesscard">
      <div className="successring" aria-hidden>
        <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} className={`goldparticle gp${i}`} />)}
      </div>
      <h3>Share purchased</h3>
      <p className="muted">{fmtUsd(amountCents)} in {project.name}. Maturity {fmtDate(maturityAt)}. Wallet balance is now {fmtUsd(balance)}.</p>
      <div className="row" style={{ marginTop: 14 }}>
        <Link href="/app?tab=Portfolio" className="btn gold">View in portfolio</Link>
        <button className="btn ghost" onClick={() => setStage("form")}>Buy more</button>
      </div>
    </div>
  );

  return (
    <div className="card investinvite">
      <div className="spread">
        <span className="badge">Minimum {fmtUsd(project.minCents)}</span>
        {purchasedCents > 0 ? <span className="badge goldb">You own {fmtUsd(purchasedCents)}</span> : null}
      </div>
      <h3 style={{ marginTop: 14 }}>Invest in {project.name}</h3>
      <p className="muted small">Wallet balance <b>{fmtUsd(balance)}</b>. Choose amount and term, then buy from your balance.</p>
      <div className="field">
        <label htmlFor={`buy-amt-${project.id}`}>Amount in USD</label>
        <input id={`buy-amt-${project.id}`} type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span className="small muted">Minimum {fmtUsd(project.minCents)}. Maximum {fmtUsd(project.maxCents)}.</span>
      </div>
      <div className="field">
        <label>Term</label>
        <div className="tabs termtabs" style={{ marginBottom: 0 }}>
          {enabled.map((t) => (
            <button key={t} type="button" className={termMonths === t ? "tab active" : "tab"} onClick={() => setTermMonths(t)}>
              {t} {t === 1 ? "month" : "months"}
            </button>
          ))}
        </div>
      </div>
      <p>Target return <b>{pct}%</b>. Target value at maturity <b>{fmtUsd(target)}</b>.</p>
      {err ? <div className="notice bad">{err}</div> : null}
      {stage === "form" ? (
        <button className="btn gold buyconfirm" disabled={amountCents < project.minCents || amountCents > project.maxCents}
          onClick={() => { setErr(""); setStage("confirm"); }}>
          Buy share from balance
        </button>
      ) : (
        <div className="buyconfirmbox">
          <div className="spread"><span>Amount</span><b>{fmtUsd(amountCents)}</b></div>
          <div className="spread"><span>Term</span><b>{termMonths} {termMonths === 1 ? "month" : "months"}</b></div>
          <div className="spread"><span>Target return</span><b>{pct}%</b></div>
          <div className="spread"><span>Target payout</span><b>{fmtUsd(target)}</b></div>
          <div className="spread"><span>Wallet balance</span><b>{fmtUsd(balance)}</b></div>
          <div className="spread"><span>Balance after buy</span><b>{fmtUsd(Math.max(0, balance - amountCents))}</b></div>
          {short > 0 ? (
            <>
              <div className="notice info" style={{ marginTop: 12 }}>Your wallet is short by <b>{fmtUsd(short)}</b> for this purchase. Add funds in your wallet, then buy from balance.</div>
              <Link href="/app?tab=Wallet" className="btn gold buyconfirm">Go to wallet</Link>
            </>
          ) : (
            <button className="btn gold buyconfirm" disabled={busy} onClick={confirmBuy}>
              {busy ? "Confirming purchase" : "Confirm purchase"}
            </button>
          )}
          <button className="btn small light" style={{ marginTop: 10 }} onClick={() => setStage("form")}>Change amount or term</button>
        </div>
      )}
      {gatewayConfigured ? (
        <button className="btn small light" style={{ marginTop: 12 }} onClick={() => setShowDirect((v) => !v)}>
          {showDirect ? "Hide direct checkout" : "Pay directly instead"}
        </button>
      ) : null}
      {gatewayConfigured && showDirect ? (
        <div style={{ marginTop: 12 }}>
          <InvestBox project={project} gatewayConfigured={gatewayConfigured} balanceCents={balance}
            enableBep20={enableBep20} enableTrc20={enableTrc20} />
        </div>
      ) : null}
      <p className="small muted" style={{ marginTop: 14 }}>Target return is an objective for the chosen term. It is not guaranteed and capital is at risk.</p>
    </div>
  );
}

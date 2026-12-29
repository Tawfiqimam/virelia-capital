"use client";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { api, AreaChart, BarChart, fmtDate, fmtUsd, LogoMark } from "@/components/ui";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const TABS = ["Overview", "Projects", "Stocks", "Users", "Investments", "Deposits", "Payments", "Withdrawals", "Exchange", "Partnership", "Support", "Content", "Settings", "Audit Log"];
const dollars = (cents: number) => String((cents || 0) / 100);
const toCents = (v: string) => Math.round(Number(v || 0) * 100);

export default function AdminPanel() {
  const [pub, setPub] = useState<Any | null>(null);
  const [data, setData] = useState<Any | null>(null);
  const [tab, setTab] = useState("Overview");
  const [msg, setMsg] = useState("");
  const [auth, setAuth] = useState({ name: "", email: "", password: "" });
  const [recovery, setRecovery] = useState(false);
  const [rec, setRec] = useState({ code: "", email: "", newPassword: "", confirmPassword: "" });
  const [recDone, setRecDone] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [investmentSearch, setInvestmentSearch] = useState("");
  const load = useCallback(async () => {
    const p = await fetch("/api/state?scope=public").then((r) => r.json()).catch(() => null);
    setPub(p);
    const res = await fetch("/api/state?scope=admin");
    if (res.ok) setData(await res.json());
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);
  async function run(fn: () => Promise<unknown>, ok: string): Promise<boolean> {
    setMsg("");
    try { await fn(); setMsg(ok); await load(); return true; }
    catch (e) { setMsg(e instanceof Error ? e.message : "Action failed."); return false; }
  }
  if (!pub) return <section className="section ownerpanel"><div className="wrap"><p className="muted">Loading admin panel.</p></div></section>;
  if (!data) {
    const setup = pub.ownerSetupOpen;
    return (
      <section className="section ownerpanel"><div className="wrap">
        <div className="card authbox">
          <div className="kicker">Admin Panel</div>
          <div className="brandrow dark"><LogoMark size={42} /><span>Virelia Capital</span></div>
          <h2 style={{ fontSize: 30 }}>{setup ? "Create the owner account" : "Admin sign in"}</h2>
          <p className="muted">
            {setup
              ? "This first account becomes the owner admin. Setup locks permanently after creation, so use a strong password and keep it private."
              : "Sign in with the owner admin account to manage projects, stocks, clients, payments and settings."}
          </p>
          {pub.storage === "none" ? <div className="notice bad">Storage is not connected yet. Connect Postgres or a private Vercel Blob store, redeploy, then return here.</div> : null}
          {recovery && !setup ? (
            <>
              <h3 style={{ marginTop: 4 }}>Owner password recovery</h3>
              <p className="muted">Enter the one time recovery code, your owner account email and a new strong password. The code works once only.</p>
              <div className="field"><label>Recovery code</label><input value={rec.code} onChange={(e) => setRec({ ...rec, code: e.target.value })} placeholder="Recovery code" autoComplete="one-time-code" /></div>
              <div className="field"><label>Owner account email</label><input type="email" value={rec.email} onChange={(e) => setRec({ ...rec, email: e.target.value })} /></div>
              <div className="field"><label>New password</label><input type="password" value={rec.newPassword} onChange={(e) => setRec({ ...rec, newPassword: e.target.value })} placeholder="At least 10 characters with letters and numbers" /></div>
              <div className="field"><label>Confirm new password</label><input type="password" value={rec.confirmPassword} onChange={(e) => setRec({ ...rec, confirmPassword: e.target.value })} /></div>
              {msg ? <div className={recDone ? "notice info" : "notice bad"}>{msg}</div> : null}
              <button className="btn gold" style={{ width: "100%" }} onClick={async () => {
                setMsg(""); setRecDone(false);
                try {
                  await api("ownerRecovery", rec);
                  setRec({ code: "", email: rec.email, newPassword: "", confirmPassword: "" });
                  setRecDone(true);
                  setMsg("Password reset complete. Sign in with your new password. If authenticator protection is enabled, you still need your authenticator code at sign in.");
                  setRecovery(false);
                  setAuth({ ...auth, email: rec.email, password: "" });
                } catch (e) { setMsg(e instanceof Error ? e.message : "Recovery failed."); }
              }}>Reset owner password</button>
              <button className="btn light" style={{ width: "100%", marginTop: 10 }} onClick={() => { setRecovery(false); setMsg(""); }}>Back to admin sign in</button>
            </>
          ) : (
            <>
              {setup ? <div className="field"><label>Owner name</label><input value={auth.name} onChange={(e) => setAuth({ ...auth, name: e.target.value })} /></div> : null}
              <div className="field"><label>Email address</label><input type="email" value={auth.email} onChange={(e) => setAuth({ ...auth, email: e.target.value })} /></div>
              <div className="field"><label>Password</label><input type="password" value={auth.password} onChange={(e) => setAuth({ ...auth, password: e.target.value })} /></div>
              {msg ? <div className={recDone ? "notice info" : "notice bad"}>{msg}</div> : null}
              <button className="btn gold" style={{ width: "100%" }} onClick={async () => {
                try {
                  await api(setup ? "adminSetup" : "login", auth);
                  await load();
                } catch (e) { setMsg(e instanceof Error ? e.message : "Sign in failed."); }
              }}>{setup ? "Create owner account" : "Sign in to admin"}</button>
              {!setup ? <button className="btn light" style={{ width: "100%", marginTop: 10 }} onClick={() => { setRecovery(true); setMsg(""); setRecDone(false); }}>Forgot password. Use recovery code</button> : null}
            </>
          )}
        </div>
      </div></section>
    );
  }
  const stats = data.stats;
  const userEmail = (id: string) => data.users.find((u: Any) => u.id === id)?.email || id;
  const projectName = (id: string) => data.projects.find((p: Any) => p.id === id)?.name || "Project";
  return (
    <div className="ownerpanel">
      <section className="panelhead">
        <div className="wrap spread">
          <div>
            <div className="brandrow"><LogoMark size={42} /><span>{data.settings.logoText}</span></div>
            <div className="eyebrow">Admin Panel</div>
            <h1 style={{ fontSize: "clamp(28px,4vw,42px)", marginBottom: 6 }}>{data.settings.siteName} control centre</h1>
            <p className="muted">Signed in as {data.me.email}. Storage connected through {data.storage}. OxaPay checkout is {data.settings.oxapayEnabled ? (data.settings.oxapayKeySet ? "on" : "on but no key is saved yet") : "off"}. Manual deposit is {data.settings.manualDepositBep20Address || data.settings.manualDepositTrc20Address ? "open" : "waiting for a deposit wallet address in Settings"}.</p>
          </div>
          <button className="btn ghost" onClick={() => run(async () => { await api("logout"); window.location.href = "/"; }, "Signed out.")}>Sign out</button>
        </div>
      </section>
      <section className="section" style={{ paddingTop: 34 }}>
        <div className="wrap">
          {msg ? <div className="notice info">{msg}</div> : null}
          {!data.settings.manualDepositBep20Address && !data.settings.manualDepositTrc20Address ? (
            <div className="notice info">Manual deposit is ready but no deposit wallet address is saved yet. Add your USDT BEP20 or TRC20 deposit wallet address in the Settings tab so clients can deposit to their wallet.</div>
          ) : null}
          {data.settings.oxapayEnabled && !data.settings.oxapayKeySet ? (
            <div className="notice info">OxaPay checkout is switched on but no merchant API key is saved yet. Add the key in the Settings tab, or switch the toggle off to keep manual deposit only.</div>
          ) : null}
          {data.settings.emailVerificationEnabled && !data.settings.emailConfigured ? (
            <div className="notice info">Email verification is switched on but not configured yet. Add the Resend API key and sender email address in the Settings tab. Account opening stays paused until email is configured.</div>
          ) : null}
          <div className="adminlayout">
          <aside className="adminside">
            <input placeholder="Search admin sections" value={navSearch} onChange={(e) => setNavSearch(e.target.value)} />
            {TABS.filter((t) => t.toLowerCase().includes(navSearch.toLowerCase())).map((t) => (
              <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>
            ))}
            <p className="small muted">Signed in as {data.me?.email}. Role {data.me?.role}.</p>
          </aside>
          <div className="adminmain">

          {tab === "Overview" && (
            <>
              <OwnerReferralCard data={data} setMsg={setMsg} />
              <div className="grid grid4">
                <div className="card"><div className="bigstat">{fmtUsd(stats.totalInvestedCents)}</div><p className="muted">Total invested</p></div>
                <div className="card"><div className="bigstat">{stats.registeredClients}</div><p className="muted">Registered clients</p></div>
                <div className="card"><div className="bigstat">{stats.activeInvestments}</div><p className="muted">Active investments</p></div>
                <div className="card"><div className="bigstat">{data.withdrawals.filter((w: Any) => w.status === "pending").length}</div><p className="muted">Pending withdrawals</p></div>
                <div className="card"><div className="bigstat">{stats.activeProjects}</div><p className="muted">Open projects</p></div>
                <div className="card"><div className="bigstat">{stats.settledInvestments}</div><p className="muted">Settled investments</p></div>
                <div className="card"><div className="bigstat">{fmtUsd(stats.payoutsApprovedCents)}</div><p className="muted">Withdrawals approved and paid</p></div>
                <div className="card"><div className="bigstat">{data.questions.filter((q: Any) => !q.answer).length}</div><p className="muted">Questions waiting</p></div>
              </div>
              <div className="grid grid2" style={{ marginTop: 20, alignItems: "start" }}>
                <div className="card"><h3>Capital by project</h3>
                  <BarChart items={data.projects.map((p: Any) => ({ label: p.name, value: p.raisedCents }))} /></div>
                <div className="card"><h3>Investment activity</h3>
                  <AreaChart points={activityPoints(data.investments)} height={200} label="Cumulative invested amount from platform records." />
                  <div className="row" style={{ marginTop: 14 }}>
                    <a className="btn small light" href="/api/admin/export?type=users">Export users CSV</a>
                    <a className="btn small light" href="/api/admin/export?type=investments">Export investments CSV</a>
                    <a className="btn small light" href="/api/admin/export?type=payments">Export payments CSV</a>
                    <a className="btn small light" href="/api/admin/export?type=commissions">Export commissions CSV</a>
                    <a className="btn small" href="/api/admin/export?type=backup">Download catalogue backup JSON</a>
                  </div>
                </div>
              </div>
              <div className="grid grid4" style={{ marginTop: 20 }}>
                <div className="card"><div className="bigstat">{data.queues?.kyc || 0}</div><p className="muted">KYC reviews waiting</p></div>
                <div className="card"><div className="bigstat">{data.queues?.support || 0}</div><p className="muted">Support conversations open</p></div>
                <div className="card"><div className="bigstat">{data.queues?.manualDeposits || 0}</div><p className="muted">Manual deposits waiting</p></div>
                <div className="card"><div className="bigstat">{data.queues?.paymentsReview || 0}</div><p className="muted">Payments to review</p></div>
                <div className="card"><div className="bigstat">{data.queues?.exchange || 0}</div><p className="muted">Exchange approvals waiting</p></div>
              </div>
              <div className="grid grid2" style={{ marginTop: 20, alignItems: "start" }}>
                <div className="card">
                  <h3>Top investors from real data</h3>
                  {(data.topInvestors || []).length ? data.topInvestors.map((r: Any, idx: number) => (
                    <div className="spread" key={r.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                      <span><b>{idx + 1}. {r.name}</b> <span className="small muted">{r.email} {r.tier}{r.rankingHidden ? " hidden from public ranking" : ""}{r.rankingOptOut ? " opted out" : ""}</span></span>
                      <b>{fmtUsd(r.totalCents)}</b>
                    </div>
                  )) : <p className="muted">No paid client investments yet. Ranking fills automatically from real investment records.</p>}
                </div>
                <div className="card">
                  <h3>Top partners from real data</h3>
                  {(data.referralStats?.topReferrers || []).filter((r: Any) => r.commissionCents > 0).length
                    ? data.referralStats.topReferrers.filter((r: Any) => r.commissionCents > 0).map((r: Any, idx: number) => (
                      <div className="spread" key={r.id} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                        <span><b>{idx + 1}. {r.name}</b> <span className="small muted">{r.email}</span></span>
                        <b>{fmtUsd(r.commissionCents)}</b>
                      </div>
                    )) : <p className="muted">No partnership commission paid yet.</p>}
                </div>
              </div>
              <div className="card" style={{ marginTop: 20 }}>
                <h3>Money integrity check</h3>
                <p className="muted">
                  Checked {data.integrity?.checkedUsers || 0} accounts against {data.integrity?.ledgerEntries || 0} ledger entries.
                  {(data.integrity?.mismatches || []).length
                    ? ` ${data.integrity.mismatches.length} account balances do not match ledger totals and need review.`
                    : " Every account balance matches its ledger total."}
                </p>
                {(data.integrity?.mismatches || []).map((m: Any) => (
                  <p className="small" key={m.email}>{m.email} balance {fmtUsd(m.balanceCents)} ledger total {fmtUsd(m.ledgerCents)}</p>
                ))}
                <h4 style={{ marginTop: 18 }}>Recent sign in activity</h4>
                {(data.loginHistory || []).slice(0, 8).map((l: Any) => (
                  <p className="small muted" key={l.id}>{fmtDate(l.at)} {l.email} {l.success ? "signed in" : "failed sign in attempt"}</p>
                ))}
              </div>
              <div className="card" style={{ marginTop: 20 }}>
                <h3>Settlement queue</h3>
                {data.investments.filter((i: Any) => i.status === "active" && i.maturityAt <= new Date().toISOString()).length
                  ? data.investments.filter((i: Any) => i.status === "active" && i.maturityAt <= new Date().toISOString()).map((i: Any) => (
                    <div className="spread" key={i.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
                      <span><b>{projectName(i.projectId)}</b> {userEmail(i.userId)}<br /><span className="small muted">Matured {fmtDate(i.maturityAt)}</span></span>
                      <span className="row"><span>{fmtUsd(i.amountCents)} target {fmtUsd(i.amountCents + i.expectedReturnCents)}</span>
                        <button className="btn small" onClick={() => run(() => api("settleInvestment", { investmentId: i.id }), "Investment settled to client balance.")}>Approve settlement</button></span>
                    </div>
                  ))
                  : <p className="muted">No matured investments are waiting. Settlements appear here at the end of each term.</p>}
              </div>
            </>
          )}

          {tab === "Projects" && <ProjectsAdmin data={data} run={run} />}
          {tab === "Stocks" && <StocksAdmin data={data} run={run} />}

          {tab === "Users" && (
            <>
            <div className="field" style={{ maxWidth: 420 }}><label>Search clients</label>
              <input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Name, email, country or invitation code" /></div>
            <div className="tablewrap"><table>
              <thead><tr><th>Client</th><th>Balance</th><th>Total invested</th><th>Membership</th><th>Identity</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {data.users.filter((u: Any) => u.role === "client" && `${u.name} ${u.email} ${u.country} ${u.referralCode}`.toLowerCase().includes(userSearch.toLowerCase())).map((u: Any) => (
                  <tr key={u.id}>
                    <td><b>{u.name}</b><br /><span className="muted small">{u.email} {u.country}</span></td>
                    <td>{fmtUsd(u.balanceCents)}</td><td>{fmtUsd(u.totalInvestedCents)}</td><td>{u.clubTier}</td>
                    <td><span className="badge navyb">{u.kycStatus}</span></td>
                    <td>{u.blocked ? <span className="badge redb">Blocked</span> : <span className="badge">Active</span>}</td>
                    <td><div className="row">
                      <button className="btn small light" onClick={() => run(() => api("kycDecision", { userId: u.id, approve: true }), "Identity approved.")}>Approve identity</button>
                      <button className="btn small light" onClick={() => run(() => api("kycDecision", { userId: u.id, approve: false }), "Identity rejected.")}>Reject</button>
                      <button className="btn small light" onClick={() => {
                        const amount = window.prompt("Balance adjustment in USD. Use a negative amount to deduct.");
                        if (!amount) return;
                        const reason = window.prompt("Reason for this adjustment. The client will see it.");
                        if (!reason) return;
                        run(() => api("balanceAdjust", { userId: u.id, amountCents: toCents(amount), reason }), "Balance adjusted and recorded in the ledger.");
                      }}>Adjust balance</button>
                      <button className="btn small light" onClick={() => {
                        const rates = window.prompt("Direct partnership percentage for this client. Leave empty to use platform percentage.", u.commissionOverride ? String(u.commissionOverride[0]) : "");
                        if (rates === null) return;
                        if (!rates.trim()) { run(() => api("userCommissionOverride", { userId: u.id, clear: true }), "Client now uses platform commission rates."); return; }
                        run(() => api("userCommissionOverride", { userId: u.id, rates: [Number(rates.trim())] }), "Client commission rates saved.");
                      }}>Commission rates</button>
                      <button className="btn small light" onClick={() => run(() => api("userRankingHide", { userId: u.id, hidden: !u.rankingHidden }), u.rankingHidden ? "Client restored to public ranking." : "Client hidden from public ranking.")}>{u.rankingHidden ? "Show in ranking" : "Hide from ranking"}</button>
                      <button className="btn small light" onClick={() => run(() => api("resetAccess", { userId: u.id }), "All sessions for this client were signed out.")}>Reset access</button>
                      <button className="btn small danger" onClick={() => run(() => api("userBlock", { userId: u.id, blocked: !u.blocked }), u.blocked ? "Client unblocked." : "Client blocked.")}>{u.blocked ? "Unblock" : "Block"}</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            </>
          )}

          {tab === "Investments" && (
            <>
            <div className="field" style={{ maxWidth: 420 }}><label>Search investments</label>
              <input value={investmentSearch} onChange={(e) => setInvestmentSearch(e.target.value)} placeholder="Project, client, status or code" /></div>
            <div className="tablewrap"><table>
              <thead><tr><th>Project</th><th>Client</th><th>Amount</th><th>Term</th><th>Target</th><th>Maturity</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {data.investments.filter((i: Any) => `${projectName(i.projectId)} ${userEmail(i.userId)} ${i.status} ${i.id}`.toLowerCase().includes(investmentSearch.toLowerCase())).map((i: Any) => (
                  <tr key={i.id}>
                    <td><b>{projectName(i.projectId)}</b><br /><span className="muted small">Source {i.source}</span></td>
                    <td>{userEmail(i.userId)}</td><td>{fmtUsd(i.amountCents)}</td>
                    <td>{i.termMonths} {i.termMonths === 1 ? "month" : "months"}</td>
                    <td>{i.targetReturnPct}% {fmtUsd(i.amountCents + i.expectedReturnCents)}</td>
                    <td>{fmtDate(i.maturityAt)}</td>
                    <td><span className="badge navyb">{i.status === "active" && i.maturityAt <= new Date().toISOString() ? "awaiting settlement" : i.status}</span></td>
                    <td>{i.status === "active" ? <div className="row">
                      <button className="btn small" onClick={() => {
                        const payout = window.prompt("Payout amount in USD to credit at settlement.", dollars(i.amountCents + i.expectedReturnCents));
                        if (!payout) return;
                        run(() => api("settleInvestment", { investmentId: i.id, payoutCents: toCents(payout), early: i.maturityAt > new Date().toISOString() }), "Investment settled to client balance.");
                      }}>Settle</button>
                      <button className="btn small light" onClick={() => {
                        const months = window.prompt("Extend maturity by how many months. Enter 1 to 12.", "1");
                        if (months) run(() => api("extendInvestment", { investmentId: i.id, months: Number(months) }), "Investment maturity extended.");
                      }}>Extend</button>
                      <button className="btn small danger" onClick={() => { if (window.confirm("Cancel this investment and refund principal to the client?")) run(() => api("cancelInvestment", { investmentId: i.id }), "Investment cancelled and principal refunded."); }}>Cancel and refund</button>
                    </div> : <span className="muted small">{i.status === "settled" ? `Paid ${fmtUsd(i.payoutCents)}` : ""}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            </>
          )}

          {tab === "Deposits" && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h3>Manual deposit queue</h3>
                <p className="muted">Check each transfer in your wallet first. Approve only when the amount, network and transaction hash match what you received. Approval credits the client wallet balance exactly once. Rejection credits nothing and the client sees your reason.</p>
                <p className="row">
                  <span className="badge goldb">{(data.manualDeposits || []).filter((d: Any) => d.status === "pending").length} pending</span>
                  <span className="badge">{(data.manualDeposits || []).filter((d: Any) => d.status === "approved").length} approved</span>
                  <span className="badge navyb">{(data.manualDeposits || []).filter((d: Any) => d.status === "rejected").length} rejected</span>
                </p>
              </div>
              <div className="tablewrap"><table>
                <thead><tr><th>Date</th><th>Client</th><th>Amount</th><th>Network</th><th>Transaction hash</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {(data.manualDeposits || []).map((d: Any) => (
                    <tr key={d.id}>
                      <td>{fmtDate(d.createdAt)}</td>
                      <td><b>{d.clientName}</b><br /><span className="small muted">{d.clientEmail}</span></td>
                      <td>{fmtUsd(d.amountCents)}</td>
                      <td>USDT {d.network}</td>
                      <td className="small" style={{ wordBreak: "break-all", maxWidth: 260 }}>{d.txHash}</td>
                      <td>
                        <span className={d.status === "approved" ? "badge" : d.status === "rejected" ? "badge redb" : "badge goldb"}>{d.status}</span>
                        {d.note ? <><br /><span className="small muted">{d.note}</span></> : null}
                        {d.decidedAt ? <><br /><span className="small muted">Decided {fmtDate(d.decidedAt)}</span></> : null}
                      </td>
                      <td>{d.status === "pending" ? (
                        <div className="row">
                          <button className="btn small" onClick={() => {
                            if (window.confirm(`Approve ${fmtUsd(d.amountCents)} for ${d.clientEmail}? The wallet balance is credited once.`)) {
                              run(() => api("manualDepositDecision", { depositId: d.id, decision: "approve" }), "Deposit approved and credited to the client wallet.");
                            }
                          }}>Approve and credit</button>
                          <button className="btn small danger" onClick={() => {
                            const note = window.prompt("Reason for rejecting this deposit. The client will see it.");
                            if (!note) return;
                            run(() => api("manualDepositDecision", { depositId: d.id, decision: "reject", note }), "Deposit rejected. Nothing was credited.");
                          }}>Reject</button>
                        </div>
                      ) : <span className="small muted">Decided</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              {!(data.manualDeposits || []).length ? <p className="muted">No manual deposits yet. Client deposit requests will appear here for approval.</p> : null}
            </>
          )}

          {tab === "Payments" && (
            <div className="tablewrap"><table>
              <thead><tr><th>Date</th><th>Client</th><th>Kind</th><th>Amount</th><th>Network and address</th><th>Status</th><th>OxaPay track and transaction</th><th>Mode</th><th>Actions</th></tr></thead>
              <tbody>
                {data.payments.map((p: Any) => (
                  <tr key={p.id}><td>{fmtDate(p.createdAt)}</td><td>{userEmail(p.userId)}</td><td>{p.kind}</td>
                    <td>{fmtUsd(p.amountCents)}{p.payAmount ? <><br /><span className="small muted">Send {p.payAmount} USDT</span></> : null}</td>
                    <td className="small"><b>USDT {p.network || "Not recorded"}</b><br />{p.address || "Hosted invoice"}</td>
                    <td><span className="badge navyb">{p.status}</span></td>
                    <td className="small">{p.trackId || "Not created"}{p.txHash ? <><br />Transaction {p.txHash}</> : null}</td><td>{p.sandbox ? "Sandbox" : "Live"}</td>
                    <td><div className="row">
                      <span className="small muted">{p.reviewState ? p.reviewState.replace("_", " ") : "No review mark"}</span>
                      <button className="btn small light" onClick={() => run(() => api("paymentReview", { paymentId: p.id, reviewState: p.reviewState === "reviewed" ? "needs_review" : "reviewed" }), "Payment review state saved.")}>{p.reviewState === "reviewed" ? "Mark for review" : "Mark reviewed"}</button>
                      {p.status !== "paid" && p.trackId ? <button className="btn small light" onClick={() => run(() => api("recheckPayment", { paymentId: p.id }), "OxaPay status checked.")}>Recheck with OxaPay</button> : null}
                    </div></td></tr>
                ))}
              </tbody>
            </table></div>
          )}

          {tab === "Withdrawals" && (
            <div className="tablewrap"><table>
              <thead><tr><th>Date</th><th>Client</th><th>Amount</th><th>Fee</th><th>Wallet</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {data.withdrawals.map((w: Any) => (
                  <tr key={w.id}><td>{fmtDate(w.createdAt)}</td><td>{userEmail(w.userId)}</td>
                    <td>{fmtUsd(w.amountCents)}</td><td>{fmtUsd(w.feeCents)}</td>
                    <td className="small">{w.network}<br />{w.walletAddress}{w.txHash ? <><br />Transaction {w.txHash}</> : null}</td>
                    <td><span className="badge navyb">{w.status}</span></td>
                    <td><div className="row">
                      {w.status === "pending" ? <button className="btn small" onClick={() => run(() => api("withdrawalDecision", { withdrawalId: w.id, decision: "approve" }), "Withdrawal approved.")}>Approve</button> : null}
                      {(w.status === "pending" || w.status === "approved") ? <button className="btn small gold" onClick={() => {
                        const txHash = window.prompt("Paste the transaction hash after you pay the client wallet.");
                        if (txHash === null) return;
                        run(() => api("withdrawalDecision", { withdrawalId: w.id, decision: "paid", txHash }), "Withdrawal marked as paid.");
                      }}>Mark paid</button> : null}
                      {w.status === "pending" ? <button className="btn small danger" onClick={() => run(() => api("withdrawalDecision", { withdrawalId: w.id, decision: "reject" }), "Withdrawal rejected and amount returned to client.")}>Reject</button> : null}
                    </div></td></tr>
                ))}
              </tbody>
            </table></div>
          )}

          {tab === "Exchange" && (
            <div className="tablewrap"><table>
              <thead><tr><th>Date</th><th>Investment</th><th>Seller</th><th>Buyer</th><th>Price</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {data.exchange.map((e: Any) => {
                  const inv = data.investments.find((i: Any) => i.id === e.investmentId);
                  return (
                    <tr key={e.id}><td>{fmtDate(e.createdAt)}</td>
                      <td>{inv ? projectName(inv.projectId) : "Investment"}</td>
                      <td>{userEmail(e.sellerId)}</td><td>{e.buyerId ? userEmail(e.buyerId) : "Waiting"}</td>
                      <td>{fmtUsd(e.priceCents)}</td><td><span className="badge navyb">{e.status.replace(/_/g, " ")}</span></td>
                      <td>{e.status === "pending_approval" ? <div className="row">
                        <button className="btn small" onClick={() => run(() => api("exchangeDecision", { listingId: e.id, approve: true }), "Transfer approved. Ownership moved and seller credited.")}>Approve transfer</button>
                        <button className="btn small danger" onClick={() => run(() => api("exchangeDecision", { listingId: e.id, approve: false }), "Transfer declined and buyer refunded.")}>Decline</button>
                      </div> : null}</td></tr>
                  );
                })}
              </tbody>
            </table></div>
          )}

          {tab === "Partnership" && <ReferralsAdmin data={data} />}
          {tab === "Support" && <SupportAdmin data={data} run={run} />}
          {tab === "Content" && <ContentAdmin data={data} run={run} />}
          {tab === "Settings" && <SettingsAdmin data={data} run={run} load={load} />}

          {tab === "Audit Log" && (
            <div className="tablewrap"><table>
              <thead><tr><th>Date</th><th>Admin</th><th>Action</th><th>Detail</th></tr></thead>
              <tbody>
                {data.audit.map((a: Any) => (
                  <tr key={a.id}><td>{fmtDate(a.createdAt)}</td><td>{a.actor}</td><td>{a.action.replace(/_/g, " ")}</td><td>{a.detail}</td></tr>
                ))}
              </tbody>
            </table></div>
          )}
          </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function activityPoints(investments: Any[]): number[] {
  if (!investments.length) return [0, 0];
  const sorted = [...investments].sort((a, b) => a.startAt.localeCompare(b.startAt));
  let running = 0;
  return [0, ...sorted.map((i) => (running += i.amountCents / 100))];
}

function ProjectsAdmin({ data, run }: Any) {
  const blank = { id: "", name: "", company: "", ticker: "", sector: "", country: "", city: "", topListed: false, image: "/images/residence.webp",
    description: "", min: "1000", max: "100000", allocation: "500000",
    r1: "2", r2: "4.2", r3: "6.5", r4: "9", r5: "11.5", r6: "14",
    enabledTerms: [1, 2, 3, 4, 5, 6], riskLevel: "Medium", featured: false, sortOrder: "100", status: "open" };
  const [form, setForm] = useState<Any>(blank);
  const [selected, setSelected] = useState<string[]>([]);
  const set = (k: string, v: unknown) => setForm({ ...form, [k]: v });
  function edit(p: Any) {
    setForm({ id: p.id, name: p.name, company: p.company, ticker: p.ticker, sector: p.sector, country: p.country, city: p.city || "", topListed: Boolean(p.topListed),
      image: p.image, description: p.description, min: dollars(p.minCents), max: dollars(p.maxCents),
      allocation: dollars(p.allocationCents), r1: p.returnsByTerm["1"], r2: p.returnsByTerm["2"], r3: p.returnsByTerm["3"],
      r4: p.returnsByTerm["4"], r5: p.returnsByTerm["5"], r6: p.returnsByTerm["6"],
      enabledTerms: p.enabledTerms?.length ? p.enabledTerms : [1, 2, 3, 4, 5, 6],
      riskLevel: p.riskLevel, featured: p.featured, sortOrder: String(p.sortOrder ?? 100), status: p.status });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <>
      <div className="card" style={{ marginBottom: 22 }}>
        <h3>{form.id ? "Edit share project" : "Add share project"}</h3>
        <div className="formgrid">
          <div className="field"><label>Project name</label><input value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div className="field"><label>Company</label><input value={form.company} onChange={(e) => set("company", e.target.value)} /></div>
          <div className="field"><label>Ticker</label><input value={form.ticker} onChange={(e) => set("ticker", e.target.value)} /></div>
          <div className="field"><label>Sector</label><input list="sectorOptions" value={form.sector} onChange={(e) => set("sector", e.target.value)} /><datalist id="sectorOptions">{(data.settings.sectors || []).map((x: string) => <option key={x} value={x} />)}</datalist></div>
          <div className="field"><label>Country</label><input value={form.country} onChange={(e) => set("country", e.target.value)} /></div>
          <div className="field"><label>City location</label><input value={form.city} onChange={(e) => set("city", e.target.value)} /></div>
          <div className="field"><label>Image address</label><input value={form.image} onChange={(e) => set("image", e.target.value)} /></div>
          <div className="field"><label>Minimum USD</label><input type="number" value={form.min} onChange={(e) => set("min", e.target.value)} /></div>
          <div className="field"><label>Maximum USD</label><input type="number" value={form.max} onChange={(e) => set("max", e.target.value)} /></div>
          <div className="field"><label>Total allocation USD</label><input type="number" value={form.allocation} onChange={(e) => set("allocation", e.target.value)} /></div>
          <div className="field"><label>Risk level</label>
            <select value={form.riskLevel} onChange={(e) => set("riskLevel", e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></div>
          <div className="field"><label>Target return 1 month percent</label><input type="number" step="0.1" value={form.r1} onChange={(e) => set("r1", e.target.value)} /></div>
          <div className="field"><label>Target return 2 months percent</label><input type="number" step="0.1" value={form.r2} onChange={(e) => set("r2", e.target.value)} /></div>
          <div className="field"><label>Target return 3 months percent</label><input type="number" step="0.1" value={form.r3} onChange={(e) => set("r3", e.target.value)} /></div>
          <div className="field"><label>Target return 4 months percent</label><input type="number" step="0.1" value={form.r4} onChange={(e) => set("r4", e.target.value)} /></div>
          <div className="field"><label>Target return 5 months percent</label><input type="number" step="0.1" value={form.r5} onChange={(e) => set("r5", e.target.value)} /></div>
          <div className="field"><label>Target return 6 months percent</label><input type="number" step="0.1" value={form.r6} onChange={(e) => set("r6", e.target.value)} /></div>
          <div className="field"><label>Status</label>
            <select value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="open">Open</option><option value="paused">Paused</option><option value="closed">Closed</option><option value="draft">Draft</option><option value="archived">Archived</option>
            </select></div>
          <div className="field"><label>Display order</label><input type="number" value={form.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} /></div>
          <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured on homepage
          </label>
          <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.topListed} onChange={(e) => set("topListed", e.target.checked)} /> Top listed share
          </label>
        </div>
        <div className="field"><label>Enabled terms</label>
          <div className="row">
            {[1, 2, 3, 4, 5, 6].map((t) => (
              <label key={t} style={{ display: "flex", gap: 7, alignItems: "center", fontWeight: 600 }}>
                <input type="checkbox" style={{ width: "auto" }} checked={form.enabledTerms.includes(t)}
                  onChange={(e) => set("enabledTerms", e.target.checked ? [...form.enabledTerms, t].sort() : form.enabledTerms.filter((x: number) => x !== t))} />
                {t} {t === 1 ? "month" : "months"}
              </label>
            ))}
          </div>
        </div>
        <div className="field"><label>Description</label><textarea rows={4} value={form.description} onChange={(e) => set("description", e.target.value)} /></div>
        <div className="row">
          <button className="btn gold" onClick={() => run(async () => {
            await api("saveProject", { id: form.id, name: form.name, company: form.company, ticker: form.ticker,
              sector: form.sector, country: form.country, city: form.city, topListed: form.topListed, image: form.image, description: form.description,
              minCents: toCents(form.min), maxCents: toCents(form.max), allocationCents: toCents(form.allocation),
              returnsByTerm: { "1": Number(form.r1), "2": Number(form.r2), "3": Number(form.r3), "4": Number(form.r4), "5": Number(form.r5), "6": Number(form.r6) },
              enabledTerms: form.enabledTerms,
              riskLevel: form.riskLevel, featured: form.featured, sortOrder: Number(form.sortOrder || 100), status: form.status });
            setForm(blank);
          }, "Project saved and published according to its status.")}>{form.id ? "Save project changes" : "Add project"}</button>
          {form.id ? <button className="btn light" onClick={() => setForm(blank)}>Cancel edit</button> : null}
        </div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="spread"><h3>Bulk status change</h3>
          <div className="row">
            {["open", "paused", "closed", "archived"].map((status) => (
              <button key={status} className="btn small light" disabled={!selected.length}
                onClick={() => run(() => api("bulkProjectStatus", { ids: selected, status }), `${selected.length} projects set to ${status}.`)}>
                Set {status}
              </button>
            ))}
          </div>
        </div>
        <p className="muted small">Select projects in the list below, then apply one status to all of them.</p>
      </div>
      <div className="tablewrap"><table>
        <thead><tr><th>Select</th><th>Project</th><th>Raised</th><th>Backers</th><th>Target returns</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {data.projects.map((p: Any) => (
            <tr key={p.id}>
              <td><input type="checkbox" style={{ width: "auto" }} checked={selected.includes(p.id)}
                onChange={(e) => setSelected(e.target.checked ? [...selected, p.id] : selected.filter((x) => x !== p.id))} /></td>
              <td><b>{p.name}</b><br /><span className="muted small">{p.company} {p.ticker} {p.sector} {p.country}</span></td>
              <td>{fmtUsd(p.raisedCents)} of {fmtUsd(p.allocationCents)}</td><td>{p.backers}</td>
              <td className="small">{[1, 2, 3, 4, 5, 6].map((t) => `${t} ${t === 1 ? "month" : "months"} ${p.returnsByTerm[String(t)] || 0}%`).join(" ")}</td>
              <td><span className="badge navyb">{p.status}</span></td>
              <td><div className="row">
                <button className="btn small light" onClick={() => edit(p)}>Edit</button>
                <button className="btn small danger" onClick={() => { if (window.confirm("Remove this project. Projects with investment history are archived so financial records stay safe.")) run(() => api("deleteProject", { id: p.id }), "Project removed or archived."); }}>Remove</button>
              </div></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}

function StocksAdmin({ data, run }: Any) {
  const blank = { id: "", ticker: "", company: "", exchange: "NASDAQ", sector: "", country: "United States",
    price: "", changePct: "0", points: "", image: "", status: "open", location: "", rankOrder: "100", visible: true, listingChecked: false };
  const [form, setForm] = useState<Any>(blank);
  const set = (k: string, v: unknown) => setForm({ ...form, [k]: v });
  function edit(s: Any) {
    setForm({ id: s.id, ticker: s.ticker, company: s.company, exchange: s.exchange, sector: s.sector,
      country: s.country, location: s.location || "", rankOrder: String(s.rankOrder ?? 100), visible: s.visible !== false, listingChecked: Boolean(s.listingChecked), price: dollars(s.priceCents), changePct: s.changePct, points: (s.points || []).join(", "),
      image: s.image, status: s.status });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  return (
    <>
      <div className="card" style={{ marginBottom: 22 }}>
        <h3>{form.id ? "Edit stock listing" : "Add stock listing"}</h3>
        <p className="muted">Watchlist prices are reference prices maintained here. Update them whenever you want the market terminal to reflect newer prices.</p>
        <div className="formgrid">
          <div className="field"><label>Ticker</label><input value={form.ticker} onChange={(e) => set("ticker", e.target.value)} /></div>
          <div className="field"><label>Company</label><input value={form.company} onChange={(e) => set("company", e.target.value)} /></div>
          <div className="field"><label>Exchange</label><input value={form.exchange} onChange={(e) => set("exchange", e.target.value)} /></div>
          <div className="field"><label>Sector</label><input value={form.sector} onChange={(e) => set("sector", e.target.value)} /></div>
          <div className="field"><label>Country</label><input value={form.country} onChange={(e) => set("country", e.target.value)} /></div>
          <div className="field"><label>Location city and country</label><input value={form.location} onChange={(e) => set("location", e.target.value)} /></div>
          <div className="field"><label>Rank order</label><input type="number" value={form.rankOrder} onChange={(e) => set("rankOrder", e.target.value)} /></div>
          <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}><input type="checkbox" style={{ width: "auto" }} checked={form.visible} onChange={(e) => set("visible", e.target.checked)} /> Visible on website</label>
          <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}><input type="checkbox" style={{ width: "auto" }} checked={form.listingChecked} onChange={(e) => set("listingChecked", e.target.checked)} /> Listing data checked</label>
          <div className="field"><label>Reference price USD</label><input type="number" step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} /></div>
          <div className="field"><label>Change percent</label><input type="number" step="0.01" value={form.changePct} onChange={(e) => set("changePct", e.target.value)} /></div>
          <div className="field"><label>Status</label>
            <select value={form.status} onChange={(e) => set("status", e.target.value)}>
              <option value="open">Open</option><option value="paused">Paused</option><option value="draft">Draft</option><option value="archived">Archived</option>
            </select></div>
        </div>
        <div className="field"><label>Chart points in USD separated by commas</label>
          <input value={form.points} onChange={(e) => set("points", e.target.value)} /></div>
        <div className="row">
          <button className="btn gold" onClick={() => run(async () => {
            await api("saveStock", { id: form.id, ticker: form.ticker, company: form.company, exchange: form.exchange,
              sector: form.sector, country: form.country, location: form.location, rankOrder: Number(form.rankOrder || 100), visible: form.visible, listingChecked: form.listingChecked, priceCents: toCents(form.price),
              changePct: Number(form.changePct), points: form.points, image: form.image, status: form.status });
            setForm(blank);
          }, "Stock listing saved.")}>{form.id ? "Save stock changes" : "Add stock"}</button>
          {form.id ? <button className="btn light" onClick={() => setForm(blank)}>Cancel edit</button> : null}
        </div>
      </div>
      <div className="tablewrap"><table>
        <thead><tr><th>Company</th><th>Exchange</th><th>Reference price</th><th>Change</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {data.stocks.map((s: Any) => (
            <tr key={s.id}><td><b>{s.ticker}</b> {s.company}<br /><span className="muted small">{s.sector} {s.country}</span></td>
              <td>{s.exchange}</td><td>{fmtUsd(s.priceCents)}</td>
              <td className={s.changePct >= 0 ? "up" : "down"}>{s.changePct >= 0 ? "up" : "down"} {Math.abs(s.changePct).toFixed(2)}%</td>
              <td><span className="badge navyb">{s.status}</span></td>
              <td><div className="row">
                <button className="btn small light" onClick={() => edit(s)}>Edit</button>
                <button className="btn small danger" onClick={() => { if (window.confirm("Archive this stock listing. It will leave the public market page.")) run(() => api("deleteStock", { id: s.id }), "Stock listing archived."); }}>Archive</button>
              </div></td></tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}

function ReferralsAdmin({ data }: Any) {
  const [clientId, setClientId] = useState("");
  const clients = data.users.filter((u: Any) => u.role === "client");
  const selected = clients.find((u: Any) => u.id === clientId) || clients[0];
  function tree(userId: string, depth: number): Any[] {
    if (depth === 0) return [];
    return data.users.filter((u: Any) => u.referredBy === userId).map((u: Any) => ({
      ...u, children: tree(u.id, depth - 1),
    }));
  }
  function renderNode(node: Any, level: number): React.ReactNode {
    return (
      <div key={node.id} style={{ marginLeft: (level - 1) * 22, padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
        <div className="spread"><span><b>{node.name}</b> <span className="muted small">{node.email}</span></span>
          <span className="badge navyb">Direct invited member</span></div>
        <p className="small muted" style={{ margin: "3px 0 0" }}>Code {node.referralCode}. Balance {fmtUsd(node.balanceCents)}.</p>
        {(node.children || []).map((child: Any) => renderNode(child, level + 1))}
      </div>
    );
  }
  return (
    <>
      <div className="grid grid3" style={{ marginBottom: 20 }}>
        <div className="card"><div className="bigstat">{fmtUsd(data.referralStats?.perLevelCents?.[0] || 0)}</div>
          <p className="muted">Direct partnership commission paid. One layer only.</p></div>
        <div className="card"><div className="bigstat">{data.settings.invitationPartnershipPct ?? 8}%</div>
          <p className="muted">Dynamic percentage on approved deposits and activated purchases. Change in Settings.</p></div>
        <div className="card"><div className="bigstat">{data.settings.referralEnabled ? "On" : "Off"}</div>
          <p className="muted">Partnership programme.</p></div>
      </div>
      <div className="grid grid2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3>Top partners</h3>
          {(data.referralStats?.topReferrers || []).length ? data.referralStats.topReferrers.map((r: Any) => (
            <div className="spread" key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span><b>{r.name}</b><br /><span className="small muted">{r.email} code {r.referralCode}</span></span>
              <span style={{ textAlign: "right" }}>{fmtUsd(r.commissionCents)}<br />
                <span className="small muted">{r.directReferrals} direct invited members</span></span>
            </div>
          )) : <p className="muted">Invitation activity will appear here from real client records.</p>}
        </div>
        <div className="card">
          <h3>Client team tree</h3>
          <div className="field"><label>Choose client</label>
            <select value={selected?.id || ""} onChange={(e) => setClientId(e.target.value)}>
              {clients.map((u: Any) => <option key={u.id} value={u.id}>{u.name} {u.email}</option>)}
            </select></div>
          {selected ? tree(selected.id, 3).length
            ? tree(selected.id, 3).map((n: Any) => renderNode(n, 1))
            : <p className="muted">This client has no invitations yet.</p>
            : <p className="muted">Registered clients will appear here.</p>}
        </div>
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3>Recent commissions</h3>
        <div className="tablewrap"><table>
          <thead><tr><th>Date</th><th>Earning client</th><th>Source client</th><th>Level and rate</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {(data.commissions || []).slice(0, 50).map((c: Any) => (
              <tr key={c.id}><td>{fmtDate(c.createdAt)}</td>
                <td>{data.users.find((u: Any) => u.id === c.earnerId)?.email || c.earnerId}</td>
                <td>{data.users.find((u: Any) => u.id === c.sourceUserId)?.email || c.sourceUserId}</td>
                <td>Level {c.level} at {c.ratePct}%</td><td>{fmtUsd(c.amountCents)}</td>
                <td><span className="badge navyb">{c.status}</span></td></tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </>
  );
}

function ContentAdmin({ data, run }: Any) {
  const [update, setUpdate] = useState({ projectId: data.projects[0]?.id || "", title: "", body: "" });
  const [ann, setAnn] = useState({ id: "", title: "", body: "", startsAt: "", endsAt: "", active: true });
  const [faq, setFaq] = useState({ id: "", q: "", a: "" });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [notifyForm, setNotifyForm] = useState({ userId: "", title: "", body: "" });
  const [spot, setSpot] = useState<Any>({ id: "", name: "", photo: "", country: "", tier: "", line: "", published: true, sortOrder: "100" });
  const [partner, setPartner] = useState<Any>({ id: "", name: "", logo: "", country: "", sector: "", website: "", published: true, sortOrder: "100" });
  return (
    <div className="grid grid2" style={{ alignItems: "start" }}>
      <div>
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Send client notification</h3>
          <div className="field"><label>Send to</label>
            <select value={notifyForm.userId} onChange={(e) => setNotifyForm({ ...notifyForm, userId: e.target.value })}>
              <option value="">All clients</option>
              {data.users.filter((u: Any) => u.role === "client").map((u: Any) => <option key={u.id} value={u.id}>{u.name} {u.email}</option>)}
            </select></div>
          <div className="field"><label>Title</label><input value={notifyForm.title} onChange={(e) => setNotifyForm({ ...notifyForm, title: e.target.value })} /></div>
          <div className="field"><label>Message</label><textarea rows={3} value={notifyForm.body} onChange={(e) => setNotifyForm({ ...notifyForm, body: e.target.value })} /></div>
          <button className="btn" onClick={() => run(async () => { await api("sendNotification", notifyForm); setNotifyForm({ userId: "", title: "", body: "" }); }, "Notification sent.")}>Send notification</button>
          <h4 style={{ marginTop: 20 }}>Recent notification history</h4>
          {(data.notifications || []).slice(0, 8).map((n: Any) => (
            <p className="small muted" key={n.id}><b>{n.title}.</b> {n.body} {fmtDate(n.createdAt)}</p>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Post project update</h3>
          <div className="field"><label>Project</label>
            <select value={update.projectId} onChange={(e) => setUpdate({ ...update, projectId: e.target.value })}>
              {data.projects.map((p: Any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></div>
          <div className="field"><label>Title</label><input value={update.title} onChange={(e) => setUpdate({ ...update, title: e.target.value })} /></div>
          <div className="field"><label>Update text</label><textarea rows={4} value={update.body} onChange={(e) => setUpdate({ ...update, body: e.target.value })} /></div>
          <button className="btn" onClick={() => run(async () => { await api("postUpdate", update); setUpdate({ ...update, title: "", body: "" }); }, "Project update published.")}>Publish update</button>
        </div>
        <div className="card">
          <h3>Client questions</h3>
          {data.questions.length ? data.questions.map((q: Any) => (
            <div key={q.id} style={{ padding: "13px 0", borderBottom: "1px solid var(--line)" }}>
              <p style={{ marginBottom: 4 }}><b>{q.userName}</b> <span className="muted small">{data.projects.find((p: Any) => p.id === q.projectId)?.name}</span></p>
              <p className="muted">{q.question}</p>
              {q.answer ? <p><b>Answer.</b> {q.answer}</p> : (
                <div className="row">
                  <input style={{ flex: 1 }} value={answers[q.id] || ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} placeholder="Write the public answer" />
                  <button className="btn small" onClick={() => run(() => api("answerQuestion", { id: q.id, answer: answers[q.id] || "" }), "Answer published on the project page.")}>Publish answer</button>
                </div>
              )}
            </div>
          )) : <p className="muted">Client questions from project pages will appear here.</p>}
        </div>
      </div>
      <div>
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Announcement banner</h3>
          <p className="muted">Schedule a banner across the top of the website. Leave dates empty to show it until you switch it off.</p>
          <div className="field"><label>Title</label><input value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} /></div>
          <div className="field"><label>Text</label><input value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} /></div>
          <div className="formgrid">
            <div className="field"><label>Starts</label><input type="datetime-local" value={ann.startsAt} onChange={(e) => setAnn({ ...ann, startsAt: e.target.value ? new Date(e.target.value).toISOString() : "" })} /></div>
            <div className="field"><label>Ends</label><input type="datetime-local" value={ann.endsAt} onChange={(e) => setAnn({ ...ann, endsAt: e.target.value ? new Date(e.target.value).toISOString() : "" })} /></div>
          </div>
          <label style={{ display: "flex", gap: 10, fontWeight: 600 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={ann.active} onChange={(e) => setAnn({ ...ann, active: e.target.checked })} /> Active
          </label>
          <button className="btn gold" style={{ marginTop: 14 }} onClick={() => run(async () => {
            await api("saveAnnouncement", ann); setAnn({ id: "", title: "", body: "", startsAt: "", endsAt: "", active: true });
          }, "Announcement saved.")}>Save announcement</button>
          {data.announcements.map((a: Any) => (
            <div className="spread" key={a.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span><b>{a.title}</b><br /><span className="small muted">{a.active ? "Active" : "Off"} {a.startsAt ? fmtDate(a.startsAt) : ""} {a.endsAt ? `to ${fmtDate(a.endsAt)}` : ""}</span></span>
              <span className="row">
                <button className="btn small light" onClick={() => setAnn({ id: a.id, title: a.title, body: a.body, startsAt: "", endsAt: "", active: a.active })}>Edit</button>
                <button className="btn small danger" onClick={() => run(() => api("deleteAnnouncement", { id: a.id }), "Announcement deleted.")}>Delete</button>
              </span>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Frequently asked questions</h3>
          <div className="field"><label>Question</label><input value={faq.q} onChange={(e) => setFaq({ ...faq, q: e.target.value })} /></div>
          <div className="field"><label>Answer</label><textarea rows={3} value={faq.a} onChange={(e) => setFaq({ ...faq, a: e.target.value })} /></div>
          <button className="btn" onClick={() => run(async () => { await api("saveFaq", faq); setFaq({ id: "", q: "", a: "" }); }, "Question saved.")}>Save question</button>
          {data.faqs.map((f: Any) => (
            <div className="spread" key={f.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span>{f.q}</span>
              <span className="row">
                <button className="btn small light" onClick={() => setFaq({ id: f.id, q: f.q, a: f.a })}>Edit</button>
                <button className="btn small danger" onClick={() => run(() => api("deleteFaq", { id: f.id }), "Question deleted.")}>Delete</button>
              </span>
            </div>
          ))}
        </div>
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Investor spotlight</h3>
          <p className="muted">Add only real investors who agreed to be shown. Never copy investor names or photos from other websites.</p>
          <div className="formgrid">
            <div className="field"><label>Name</label><input value={spot.name} onChange={(e) => setSpot({ ...spot, name: e.target.value })} /></div>
            <div className="field"><label>Photo address</label><input value={spot.photo} onChange={(e) => setSpot({ ...spot, photo: e.target.value })} /></div>
            <div className="field"><label>Country</label><input value={spot.country} onChange={(e) => setSpot({ ...spot, country: e.target.value })} /></div>
            <div className="field"><label>Membership title</label><input value={spot.tier} onChange={(e) => setSpot({ ...spot, tier: e.target.value })} /></div>
            <div className="field"><label>Display order</label><input type="number" value={spot.sortOrder} onChange={(e) => setSpot({ ...spot, sortOrder: e.target.value })} /></div>
            <label style={{ display: "flex", gap: 10, fontWeight: 600, alignItems: "center" }}>
              <input type="checkbox" style={{ width: "auto" }} checked={spot.published} onChange={(e) => setSpot({ ...spot, published: e.target.checked })} /> Published
            </label>
          </div>
          <div className="field"><label>Short line</label><textarea rows={2} value={spot.line} onChange={(e) => setSpot({ ...spot, line: e.target.value })} /></div>
          <button className="btn" onClick={() => run(async () => {
            await api("saveSpotlight", { ...spot, sortOrder: Number(spot.sortOrder || 100) });
            setSpot({ id: "", name: "", photo: "", country: "", tier: "", line: "", published: true, sortOrder: "100" });
          }, "Investor spotlight saved.")}>{spot.id ? "Save spotlight changes" : "Add spotlight investor"}</button>
          {(data.spotlights || []).map((x: Any) => (
            <div className="spread" key={x.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span><b>{x.name}</b><br /><span className="small muted">{x.country} {x.tier} {x.published ? "Published" : "Unpublished"}</span></span>
              <span className="row">
                <button className="btn small light" onClick={() => setSpot({ ...x, sortOrder: String(x.sortOrder ?? 100) })}>Edit</button>
                <button className="btn small danger" onClick={() => { if (window.confirm("Remove this spotlight profile.")) run(() => api("deleteSpotlight", { id: x.id }), "Spotlight profile removed."); }}>Remove</button>
              </span>
            </div>
          ))}
        </div>
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Partner companies</h3>
          <p className="muted">Add only companies with a real agreement. Market watchlist companies are never shown as partners.</p>
          <div className="formgrid">
            <div className="field"><label>Company name</label><input value={partner.name} onChange={(e) => setPartner({ ...partner, name: e.target.value })} /></div>
            <div className="field"><label>Logo address</label><input value={partner.logo} onChange={(e) => setPartner({ ...partner, logo: e.target.value })} /></div>
            <div className="field"><label>Country</label><input value={partner.country} onChange={(e) => setPartner({ ...partner, country: e.target.value })} /></div>
            <div className="field"><label>Sector</label><input value={partner.sector} onChange={(e) => setPartner({ ...partner, sector: e.target.value })} /></div>
            <div className="field"><label>Website</label><input value={partner.website} onChange={(e) => setPartner({ ...partner, website: e.target.value })} /></div>
            <div className="field"><label>Display order</label><input type="number" value={partner.sortOrder} onChange={(e) => setPartner({ ...partner, sortOrder: e.target.value })} /></div>
            <label style={{ display: "flex", gap: 10, fontWeight: 600, alignItems: "center" }}>
              <input type="checkbox" style={{ width: "auto" }} checked={partner.published} onChange={(e) => setPartner({ ...partner, published: e.target.checked })} /> Published
            </label>
          </div>
          <button className="btn" onClick={() => run(async () => {
            await api("savePartner", { ...partner, sortOrder: Number(partner.sortOrder || 100) });
            setPartner({ id: "", name: "", logo: "", country: "", sector: "", website: "", published: true, sortOrder: "100" });
          }, "Partner company saved.")}>{partner.id ? "Save partner changes" : "Add partner company"}</button>
          {(data.partners || []).map((x: Any) => (
            <div className="spread" key={x.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
              <span><b>{x.name}</b><br /><span className="small muted">{x.sector} {x.country} {x.published ? "Published" : "Unpublished"}</span></span>
              <span className="row">
                <button className="btn small light" onClick={() => setPartner({ ...x, sortOrder: String(x.sortOrder ?? 100) })}>Edit</button>
                <button className="btn small danger" onClick={() => { if (window.confirm("Remove this partner company.")) run(() => api("deletePartner", { id: x.id }), "Partner company removed."); }}>Remove</button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingsAdmin({ data, run, load }: Any) {
  const s = data.settings;
  const [form, setForm] = useState<Any>({
    siteName: s.siteName, logoText: s.logoText, tagline: s.tagline, heroTitle: s.heroTitle,
    heroSub: s.heroSub, heroImage: s.heroImage, supportEmail: s.supportEmail,
    minDeposit: dollars(s.minDepositCents), minWithdraw: dollars(s.minWithdrawCents),
    withdrawFeePct: s.withdrawFeePct, maintenance: s.maintenance,
    requireKycWithdraw: s.requireKycWithdraw, oxapaySandbox: s.oxapaySandbox,
    oxapayEnabled: s.oxapayEnabled === true,
    manualDepositBep20Address: s.manualDepositBep20Address || "",
    manualDepositTrc20Address: s.manualDepositTrc20Address || "",
    manualDepositInstructions: s.manualDepositInstructions || "",
    referralEnabled: s.referralEnabled, referralRates: s.referralRates || [8, 0, 0],
    profitUnlockDays: s.profitUnlockDays ?? 7, invitationPartnershipPct: s.invitationPartnershipPct ?? 8,
    referralMin: dollars(s.referralMinInvestmentCents), minInvestment: dollars(s.minInvestmentCents),
    checkoutMode: s.checkoutMode || "qr", enableBep20: s.enableBep20 !== false,
    enableTrc20: s.enableTrc20 !== false, paymentLifetime: s.paymentLifetimeMinutes || 60,
    oxapayKey: "", emailFrom: s.emailFrom || "", resendKey: "",
    emailVerificationEnabled: s.emailVerificationEnabled === true,
    clubTiers: (s.clubTiers || []).map((t: Any) => ({ name: t.name, min: dollars(t.minInvestedCents) })),
    aboutText: s.aboutText || "", footerText: s.footerText || "",
    howSteps: s.howSteps || [], socialLinks: s.socialLinks || {},
    sectorsText: (s.sectors || []).join("\n"),
    registrationEnabled: s.registrationEnabled !== false,
    requireKycInvest: Boolean(s.requireKycInvest),
    rankingEnabled: s.rankingEnabled !== false, rankingLimit: s.rankingLimit || 10,
    legalPages: s.legalPages || { terms: "", privacy: "", risk: "" },
  });
  const [sub, setSub] = useState<Any>({ name: "", email: "", password: "", permissions: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: string, v: unknown) => setForm((f: Any) => ({ ...f, [k]: v }));
  async function saveAll() {
    if (saving) return;
    const bep20 = String(form.manualDepositBep20Address || "").replace(/\s+/g, "");
    const trc20 = String(form.manualDepositTrc20Address || "").replace(/\s+/g, "");
    const fail = (text: string, fieldId: string) => {
      setSaveNote({ ok: false, text });
      document.getElementById(fieldId)?.scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById(fieldId)?.focus();
    };
    if (bep20 && !/^0x[0-9a-fA-F]{40}$/.test(bep20)) {
      fail("USDT BEP20 deposit wallet address is not valid. It must start with 0x and have 42 characters, or leave the field empty.", "manual-bep20-address");
      return;
    }
    if (trc20 && !/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trc20)) {
      fail("USDT TRC20 deposit wallet address is not valid. It must start with T and have 34 characters, or leave the field empty.", "manual-trc20-address");
      return;
    }
    if (form.emailFrom && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.emailFrom).replace(/^.*<([^>]+)>.*$/, "$1").trim())) {
      fail("Sender email address is not valid. Check the Email verification card.", "sender-email-address");
      return;
    }
    setSaving(true);
    setSaveNote(null);
    try {
      await api("saveSettings", settingsPayload({ ...form, manualDepositBep20Address: bep20, manualDepositTrc20Address: trc20 }, false));
      setForm((f: Any) => ({ ...f, oxapayKey: "", resendKey: "", manualDepositBep20Address: bep20, manualDepositTrc20Address: trc20 }));
      await load();
      setSaveNote({ ok: true, text: "Settings saved successfully. Manual deposit addresses and toggles are now live." });
    } catch (e) {
      setSaveNote({ ok: false, text: e instanceof Error ? e.message : "Settings could not be saved. Please try again." });
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="grid grid2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Brand and homepage</h3>
        <div className="formgrid">
          <div className="field"><label>Site name</label><input value={form.siteName} onChange={(e) => set("siteName", e.target.value)} /></div>
          <div className="field"><label>Logo text</label><input value={form.logoText} onChange={(e) => set("logoText", e.target.value)} /></div>
        </div>
        <div className="field"><label>Tagline</label><input value={form.tagline} onChange={(e) => set("tagline", e.target.value)} /></div>
        <div className="field"><label>Hero heading</label><textarea rows={2} value={form.heroTitle} onChange={(e) => set("heroTitle", e.target.value)} /></div>
        <div className="field"><label>Hero text</label><textarea rows={3} value={form.heroSub} onChange={(e) => set("heroSub", e.target.value)} /></div>
        <div className="field"><label>Hero image address</label><input value={form.heroImage} onChange={(e) => set("heroImage", e.target.value)} /></div>
        <div className="field"><label>Support email</label><input value={form.supportEmail} onChange={(e) => set("supportEmail", e.target.value)} /></div>
        <div className="field"><label>Hero image choice</label>
          <select value={["/images/hero-exchange.webp", "/images/tower.jpg", "/images/skyline.webp", "/images/trading-desk.jpg"].includes(form.heroImage) ? form.heroImage : "custom"}
            onChange={(e) => { if (e.target.value !== "custom") set("heroImage", e.target.value); }}>
            <option value="/images/hero-exchange.webp">Trading floor</option>
            <option value="/images/tower.jpg">Financial tower</option>
            <option value="/images/skyline.webp">City skyline</option>
            <option value="/images/trading-desk.jpg">Trading desk</option>
            <option value="custom">Custom image address above</option>
          </select></div>
        <div className="field"><label>About text</label><textarea rows={4} value={form.aboutText} onChange={(e) => set("aboutText", e.target.value)} /></div>
        <div className="field"><label>Footer text</label><textarea rows={2} value={form.footerText} onChange={(e) => set("footerText", e.target.value)} /></div>
        <h3 style={{ marginTop: 22 }}>How it works steps</h3>
        {(form.howSteps || []).map((step: Any, i: number) => (
          <div key={i}>
            <div className="field"><label>Step {i + 1} title</label>
              <input value={step.title} onChange={(e) => { const steps = [...form.howSteps]; steps[i] = { ...steps[i], title: e.target.value }; set("howSteps", steps); }} /></div>
            <div className="field"><label>Step {i + 1} text</label>
              <textarea rows={2} value={step.text} onChange={(e) => { const steps = [...form.howSteps]; steps[i] = { ...steps[i], text: e.target.value }; set("howSteps", steps); }} /></div>
          </div>
        ))}
        <h3 style={{ marginTop: 22 }}>Social links</h3>
        <div className="formgrid">
          {["facebook", "telegram", "x", "youtube", "linkedin"].map((name) => (
            <div className="field" key={name}><label style={{ textTransform: "capitalize" }}>{name}</label>
              <input value={form.socialLinks?.[name] || ""} onChange={(e) => set("socialLinks", { ...form.socialLinks, [name]: e.target.value })} /></div>
          ))}
        </div>
        <div className="field"><label>Sectors and categories, one per line</label>
          <textarea rows={6} value={form.sectorsText} onChange={(e) => set("sectorsText", e.target.value)} /></div>
        <h3 style={{ marginTop: 22 }}>Legal pages</h3>
        <p className="small muted">Write each section with a heading line starting with two hash marks, then the paragraph below it. Leave a blank line between sections.</p>
        <div className="field"><label>Terms page</label>
          <textarea rows={10} value={form.legalPages.terms} onChange={(e) => set("legalPages", { ...form.legalPages, terms: e.target.value })} /></div>
        <div className="field"><label>Privacy page</label>
          <textarea rows={10} value={form.legalPages.privacy} onChange={(e) => set("legalPages", { ...form.legalPages, privacy: e.target.value })} /></div>
        <div className="field"><label>Risk page</label>
          <textarea rows={10} value={form.legalPages.risk} onChange={(e) => set("legalPages", { ...form.legalPages, risk: e.target.value })} /></div>
        <h3 style={{ marginTop: 22 }}>Membership tiers</h3>
        {form.clubTiers.map((t: Any, i: number) => (
          <div className="formgrid" key={i}>
            <div className="field"><label>Tier name</label>
              <input value={t.name} onChange={(e) => { const tiers = [...form.clubTiers]; tiers[i] = { ...tiers[i], name: e.target.value }; set("clubTiers", tiers); }} /></div>
            <div className="field"><label>Total invested from USD</label>
              <input type="number" value={t.min} onChange={(e) => { const tiers = [...form.clubTiers]; tiers[i] = { ...tiers[i], min: e.target.value }; set("clubTiers", tiers); }} /></div>
          </div>
        ))}
      </div>
      <div>
        <OwnerReferralCard data={data} plain />
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Email verification</h3>
          <p className="muted">
            Account opening codes and withdrawal codes are sent by email through Resend.
            Paste your Resend API key and sender email address here. The key is encrypted on the server and never shown in full again.
            {s.resendKeySet ? ` Current key ${s.resendKeyMasked}.` : " No key is saved yet."}
          </p>
          <p className="row">
            <span className={form.emailVerificationEnabled ? "badge" : "badge navyb"}>
              {form.emailVerificationEnabled ? "Email verification is on" : "Email verification is off"}
            </span>
            <span className={s.emailConfigured ? "badge" : "badge redb"}>
              {s.emailConfigured ? "Email sending configured" : "Email sending not configured"}
            </span>
          </p>
          <label style={{ display: "flex", gap: 10, fontWeight: 700, alignItems: "center", margin: "14px 0" }}>
            <input type="checkbox" role="switch" style={{ width: "auto" }} checked={form.emailVerificationEnabled}
              onChange={(e) => set("emailVerificationEnabled", e.target.checked)} />
            <span>Require email verification code</span>
          </label>
          <p className="small muted">
            {form.emailVerificationEnabled
              ? "Account opening needs an email code and withdrawal needs authenticator plus email code. Save all settings to apply."
              : "Account opening works directly without an email code. Withdrawal needs the authenticator code only. Save all settings to apply."}
          </p>
          {form.emailVerificationEnabled && !s.emailConfigured ? (
            <p className="small muted">Account opening stays paused until the key and sender address are saved. Use a sender address on a domain verified in your Resend account.</p>
          ) : null}
          <div className="field"><label>Sender email address</label>
            <input id="sender-email-address" type="email" value={form.emailFrom} onChange={(e) => set("emailFrom", e.target.value)}
              placeholder="support@yourcompany.com" autoComplete="off" /></div>
          <div className="field"><label>Resend API key</label>
            <input type="password" value={form.resendKey} onChange={(e) => set("resendKey", e.target.value)} autoComplete="off"
              placeholder={s.resendKeySet ? "Leave empty to keep the saved key" : "Paste Resend API key"} /></div>
          <div className="row">
            <button className="btn small light" onClick={() => run(() => api("testEmail"), "Test email sent to your admin email address. Check your inbox.")}>
              Send test email
            </button>
            {s.resendKeySet ? (
              <button className="btn small danger" onClick={() => run(() => api("saveSettings", { ...settingsPayload(form, false), clearResendKey: true }), "Email key removed.")}>
                Remove saved email key
              </button>
            ) : null}
          </div>
          <p className="small muted">Save all settings first, then send the test email to confirm delivery.</p>
        </div>
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>Manual deposit</h3>
          <p className="muted">
            Clients send USDT to your deposit wallet, then submit the amount and transaction hash in their Wallet tab.
            You approve each deposit in the Deposits tab and the wallet balance is credited once.
            Leave an address empty to keep that network closed. Addresses are shown to signed in clients only.
          </p>
          <p className="row">
            <span className={form.manualDepositBep20Address ? "badge" : "badge navyb"}>
              {form.manualDepositBep20Address ? "USDT BEP20 deposit open" : "USDT BEP20 deposit closed"}
            </span>
            <span className={form.manualDepositTrc20Address ? "badge" : "badge navyb"}>
              {form.manualDepositTrc20Address ? "USDT TRC20 deposit open" : "USDT TRC20 deposit closed"}
            </span>
          </p>
          <div className="field"><label>USDT BEP20 deposit wallet address</label>
            <input id="manual-bep20-address" value={form.manualDepositBep20Address} onChange={(e) => set("manualDepositBep20Address", e.target.value)}
              placeholder="Paste your BEP20 wallet address starting with 0x" autoComplete="off" spellCheck={false} /></div>
          <div className="field"><label>USDT TRC20 deposit wallet address</label>
            <input id="manual-trc20-address" value={form.manualDepositTrc20Address} onChange={(e) => set("manualDepositTrc20Address", e.target.value)}
              placeholder="Paste your TRC20 wallet address starting with T" autoComplete="off" spellCheck={false} /></div>
          <div className="field"><label>Minimum deposit USD</label>
            <input type="number" value={form.minDeposit} onChange={(e) => set("minDeposit", e.target.value)} />
            <span className="small muted">The same minimum applies to manual deposit and gateway deposit.</span></div>
          <div className="field"><label>Deposit instruction text for clients</label>
            <textarea rows={3} value={form.manualDepositInstructions}
              onChange={(e) => set("manualDepositInstructions", e.target.value)} /></div>
          <p className="small muted">Check the address and network carefully before saving. Clients send real funds to this address.</p>
          <button type="button" className="btn gold" disabled={saving} onClick={saveAll}>
            {saving ? "Saving settings" : "Save manual deposit settings"}
          </button>
          {saveNote ? <div className={saveNote.ok ? "notice ok" : "notice bad"} style={{ marginTop: 14 }} role="status">{saveNote.text}</div> : null}
        </div>
        <div className="card" style={{ marginBottom: 20 }}>
          <h3>OxaPay payment gateway</h3>
          <p className="muted">
            Paste your OxaPay merchant API key here and payment integration is complete. The key is encrypted on the server and never shown in full again.
            {s.oxapayKeySet ? ` Current key ${s.oxapayKeyMasked}.` : " No key is saved yet."}
          </p>
          <p className="row">
            <span className={form.oxapayEnabled ? "badge" : "badge navyb"}>
              {form.oxapayEnabled ? "OxaPay checkout is on" : "OxaPay checkout is off"}
            </span>
            <span className={s.oxapayKeySet ? "badge" : "badge redb"}>
              {s.oxapayKeySet ? "Merchant key saved" : "Merchant key not saved"}
            </span>
          </p>
          <label style={{ display: "flex", gap: 10, fontWeight: 700, alignItems: "center", margin: "14px 0" }}>
            <input type="checkbox" role="switch" style={{ width: "auto" }} checked={form.oxapayEnabled}
              onChange={(e) => set("oxapayEnabled", e.target.checked)} />
            <span>Enable OxaPay checkout</span>
          </label>
          <p className="small muted">
            {form.oxapayEnabled
              ? "Clients will see OxaPay checkout after you save all settings and a merchant key is saved."
              : "Clients see manual deposit only. No OxaPay checkout and no gateway message is shown. Save all settings to apply."}
          </p>
          <div className="notice info">
            Current site address: {typeof window !== "undefined" ? window.location.origin : ""}
            {data.config?.configuredSiteUrl ? ` Configured site address: ${data.config.configuredSiteUrl}.` : " No fixed site address is configured, so payment links follow the address clients use to open the site."}
            {" "}OxaPay callback address: {(data.config?.configuredSiteUrl || (typeof window !== "undefined" ? window.location.origin : ""))}{data.config?.oxapayCallbackPath || "/api/oxapay/callback"}
          </div>
          <div className="field"><label>OxaPay merchant API key</label>
            <input type="password" value={form.oxapayKey} onChange={(e) => set("oxapayKey", e.target.value)} autoComplete="off"
              placeholder={s.oxapayKeySet ? "Leave empty to keep the saved key" : "Paste merchant API key"} /></div>
          <div className="field"><label>Checkout mode</label>
            <select value={form.checkoutMode} onChange={(e) => set("checkoutMode", e.target.value)}>
              <option value="qr">In site USDT QR checkout</option>
              <option value="hosted">Hosted OxaPay invoice page</option>
            </select>
            <span className="small muted">The in site checkout shows the USDT address, exact amount, QR code and live status inside your website.</span>
          </div>
          <div className="formgrid">
            <label style={{ display: "flex", gap: 10, fontWeight: 600 }}>
              <input type="checkbox" style={{ width: "auto" }} checked={form.enableBep20} onChange={(e) => set("enableBep20", e.target.checked)} />
              <span>Enable USDT BEP20</span>
            </label>
            <label style={{ display: "flex", gap: 10, fontWeight: 600 }}>
              <input type="checkbox" style={{ width: "auto" }} checked={form.enableTrc20} onChange={(e) => set("enableTrc20", e.target.checked)} />
              <span>Enable USDT TRC20</span>
            </label>
          </div>
          <div className="field"><label>Payment lifetime in minutes</label>
            <input type="number" min="15" max="2880" value={form.paymentLifetime} onChange={(e) => set("paymentLifetime", e.target.value)} /></div>
          <label style={{ display: "flex", gap: 10, fontWeight: 600 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.oxapaySandbox} onChange={(e) => set("oxapaySandbox", e.target.checked)} />
            <span>OxaPay sandbox mode for payment testing</span>
          </label>
          <p className="small muted">Keep sandbox on while you run your first payment check. Switch it off when you are ready for live client payments.</p>
          {s.oxapayKeySet ? (
            <button className="btn small danger" onClick={() => run(() => api("saveSettings", settingsPayload(form, true)), "OxaPay key removed. Payments are now switched off.")}>Remove saved key</button>
          ) : null}
        </div>
        <div className="card">
          <h3>Money and platform rules</h3>
          <div className="formgrid">
            <div className="field"><label>Minimum deposit USD</label><input type="number" value={form.minDeposit} onChange={(e) => set("minDeposit", e.target.value)} /></div>
            <div className="field"><label>Minimum withdrawal USD</label><input type="number" value={form.minWithdraw} onChange={(e) => set("minWithdraw", e.target.value)} /></div>
            <div className="field"><label>Withdrawal fee percent</label><input type="number" step="0.1" value={form.withdrawFeePct} onChange={(e) => set("withdrawFeePct", e.target.value)} /></div>
            <div className="field"><label>Default minimum investment USD</label><input type="number" value={form.minInvestment} onChange={(e) => set("minInvestment", e.target.value)} /></div>
          </div>
          <h3 style={{ marginTop: 22 }}>Partnership commission</h3>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 12 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.referralEnabled} onChange={(e) => set("referralEnabled", e.target.checked)} />
            <span>Partnership programme enabled</span>
          </label>
          <p className="muted small">Direct invited members only. One layer. Percentage applies to approved deposits and activated share purchases, future events only.</p>
          <div className="formgrid">
            <div className="field"><label>Invitation partnership percentage</label>
              <input type="number" step="0.1" min="0" max="100" value={form.invitationPartnershipPct}
                onChange={(e) => set("invitationPartnershipPct", e.target.value)} /></div>
            <div className="field"><label>Profit unlock after days</label>
              <input type="number" min="0" max="365" value={form.profitUnlockDays}
                onChange={(e) => set("profitUnlockDays", e.target.value)} /></div>
            <div className="field"><label>Minimum purchase for commission USD</label>
              <input type="number" value={form.referralMin} onChange={(e) => set("referralMin", e.target.value)} /></div>
          </div>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.requireKycWithdraw} onChange={(e) => set("requireKycWithdraw", e.target.checked)} />
            <span>Require approved identity verification before withdrawal</span>
          </label>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.maintenance} onChange={(e) => set("maintenance", e.target.checked)} />
            <span>Maintenance mode. Pauses deposits and new investments.</span>
          </label>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.registrationEnabled} onChange={(e) => set("registrationEnabled", e.target.checked)} />
            <span>New client registration enabled</span>
          </label>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.requireKycInvest} onChange={(e) => set("requireKycInvest", e.target.checked)} />
            <span>Require approved identity verification before investing</span>
          </label>
          <h3 style={{ marginTop: 22 }}>Top Investors ranking</h3>
          <label style={{ display: "flex", gap: 10, fontWeight: 600, marginBottom: 10 }}>
            <input type="checkbox" style={{ width: "auto" }} checked={form.rankingEnabled} onChange={(e) => set("rankingEnabled", e.target.checked)} />
            <span>Show Top Investors ranking on the website</span>
          </label>
          <div className="field"><label>Number of ranks to show</label>
            <input type="number" min="1" max="50" value={form.rankingLimit} onChange={(e) => set("rankingLimit", e.target.value)} /></div>
        </div>
      </div>
      <ChangePasswordAdmin run={run} />
      <div className="card">
        <h3>Authenticator two factor protection</h3>
        <p className="muted">Protect this admin account with an authenticator app. After setup, sign in needs your password and a 6 digit code.</p>
        <TotpAdmin data={data} run={run} />
      </div>
      <div className="card">
        <h3>Sub admin accounts</h3>
        <p className="muted">Only the owner admin can create sub admin accounts and manage payment keys. Content permission covers projects, stocks and website content. Clients permission covers client records, identity review and support. Finance permission covers balance changes, settlements, withdrawals and exchange approvals.</p>
        {data.me?.role === "admin" ? (
          <>
            <div className="formgrid">
              <div className="field"><label>Name</label><input value={sub.name} onChange={(e) => setSub({ ...sub, name: e.target.value })} /></div>
              <div className="field"><label>Email address</label><input type="email" value={sub.email} onChange={(e) => setSub({ ...sub, email: e.target.value })} /></div>
              <div className="field"><label>Password</label><input type="password" value={sub.password} onChange={(e) => setSub({ ...sub, password: e.target.value })} /></div>
            </div>
            <div className="row">
              {["content", "clients", "finance"].map((perm) => (
                <label key={perm} style={{ display: "flex", gap: 8, fontWeight: 600, textTransform: "capitalize" }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={sub.permissions.includes(perm)}
                    onChange={(e) => setSub({ ...sub, permissions: e.target.checked ? [...sub.permissions, perm] : sub.permissions.filter((x: string) => x !== perm) })} />
                  {perm}
                </label>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 14 }} onClick={() => run(async () => {
              await api("createSubAdmin", sub); setSub({ name: "", email: "", password: "", permissions: [] });
            }, "Sub admin account created.")}>Create sub admin</button>
          </>
        ) : <p className="muted">Your sub admin account cannot manage admin roles or payment keys.</p>}
        {data.users.filter((u: Any) => u.role === "subadmin").map((u: Any) => (
          <div className="spread" key={u.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
            <span><b>{u.name}</b><br /><span className="small muted">{u.email} {(u.permissions || []).join(", ")} {u.blocked ? "Disabled" : "Active"}</span></span>
            {data.me?.role === "admin" && !u.blocked ? (
              <button className="btn small danger" onClick={() => { if (window.confirm("Disable this sub admin account.")) run(() => api("deleteSubAdmin", { userId: u.id }), "Sub admin account disabled."); }}>Disable</button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="settingsavebar">
        <div>
          <b>Settings</b>
          <span className="small muted"> Press save after any change on this page.</span>
          {saveNote ? <div className={saveNote.ok ? "notice ok" : "notice bad"} style={{ margin: "10px 0 0" }} role="status">{saveNote.text}</div> : null}
        </div>
        <button type="button" className="btn gold" disabled={saving} onClick={saveAll}>
          {saving ? "Saving settings" : "Save all settings"}
        </button>
      </div>
    </div>
  );
}
function settingsPayload(form: Any, clearOxapayKey: boolean) {
  return {
    siteName: form.siteName, logoText: form.logoText, tagline: form.tagline,
    heroTitle: form.heroTitle, heroSub: form.heroSub, heroImage: form.heroImage,
    supportEmail: form.supportEmail,
    minDepositCents: toCents(form.minDeposit), minWithdrawCents: toCents(form.minWithdraw),
    withdrawFeePct: Number(form.withdrawFeePct), maintenance: form.maintenance,
    requireKycWithdraw: form.requireKycWithdraw, oxapaySandbox: form.oxapaySandbox,
    oxapayEnabled: form.oxapayEnabled,
    manualDepositBep20Address: form.manualDepositBep20Address,
    manualDepositTrc20Address: form.manualDepositTrc20Address,
    manualDepositInstructions: form.manualDepositInstructions,
    minInvestmentCents: toCents(form.minInvestment),
    referralEnabled: form.referralEnabled,
    referralRates: [Number(form.invitationPartnershipPct), 0, 0],
    profitUnlockDays: Number(form.profitUnlockDays),
    invitationPartnershipPct: Number(form.invitationPartnershipPct),
    referralMinInvestmentCents: toCents(form.referralMin),
    checkoutMode: form.checkoutMode, enableBep20: form.enableBep20,
    enableTrc20: form.enableTrc20, paymentLifetimeMinutes: Number(form.paymentLifetime),
    oxapayKey: form.oxapayKey,
    emailFrom: form.emailFrom, resendKey: form.resendKey,
    emailVerificationEnabled: form.emailVerificationEnabled,
    clearOxapayKey,
    clubTiers: form.clubTiers.map((t: Any) => ({ name: t.name, minInvestedCents: toCents(t.min) })),
    aboutText: form.aboutText, footerText: form.footerText,
    howSteps: form.howSteps, socialLinks: form.socialLinks,
    sectors: String(form.sectorsText || "").split("\n").map((x: string) => x.trim()).filter(Boolean),
    registrationEnabled: form.registrationEnabled, requireKycInvest: form.requireKycInvest,
    rankingEnabled: form.rankingEnabled, rankingLimit: Number(form.rankingLimit || 10),
    legalPages: form.legalPages,
  };
}

function SupportAdmin({ data, run }: Any) {
  const [replies, setReplies] = useState<Record<string, string>>({});
  return (
    <div className="grid grid2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Client support inbox</h3>
        {(data.tickets || []).length ? data.tickets.map((t: Any) => {
          const client = data.users.find((u: Any) => u.id === t.userId);
          return (
            <div key={t.id} style={{ borderTop: "1px solid var(--line)", padding: "16px 0" }}>
              <div className="spread"><b>{t.subject}</b><span className="badge navyb">{t.status}</span></div>
              <p className="small muted">{client ? `${client.name} ${client.email}` : t.userId} opened {fmtDate(t.createdAt)}</p>
              {t.messages.map((m: Any, i: number) => (
                <p className="small muted" key={i}><b>{m.from === "admin" ? "Support team" : "Client"}.</b> {m.body}</p>
              ))}
              <div className="row" style={{ marginTop: 10 }}>
                <input style={{ flex: 1 }} placeholder="Write your reply" value={replies[t.id] || ""}
                  onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })} />
                <button className="btn small" onClick={() => run(async () => {
                  await api("supportReply", { ticketId: t.id, message: replies[t.id] || "" });
                  setReplies({ ...replies, [t.id]: "" });
                }, "Support reply sent.")}>Reply</button>
                <button className="btn small light" onClick={() => run(() => api("supportClose", { ticketId: t.id, reopen: t.status === "closed" }), t.status === "closed" ? "Conversation reopened." : "Conversation closed.")}>
                  {t.status === "closed" ? "Reopen" : "Close"}
                </button>
              </div>
            </div>
          );
        }) : <p className="muted">No support conversations yet.</p>}
      </div>
      <div className="card">
        <h3>Smart Auto Invest rules</h3>
        {(data.autoInvestRules || []).length ? (
          <div className="tablewrap"><table>
            <thead><tr><th>Client</th><th>Amount</th><th>Term</th><th>Sector</th><th>Risk limit</th><th>Balance</th></tr></thead>
            <tbody>{data.autoInvestRules.map((r: Any) => (
              <tr key={r.userId}><td><b>{r.name}</b><br /><span className="small muted">{r.email}</span></td>
                <td>{fmtUsd(r.rule.amountCents)}</td><td>{r.rule.termMonths} months</td><td>{r.rule.sector || "Any sector"}</td>
                <td>{r.rule.maxRisk}</td><td>{fmtUsd(r.balanceCents)}</td></tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted">No active Smart Auto Invest rules.</p>}
      </div>
    </div>
  );
}

function ChangePasswordAdmin({ run }: Any) {
  const [pass, setPass] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  return (
    <div className="card">
      <h3>Change admin password</h3>
      <p className="muted">Enter your current password and a new strong password. Other sessions will be signed out.</p>
      <div className="field"><label>Current password</label>
        <input type="password" value={pass.currentPassword} onChange={(e) => setPass({ ...pass, currentPassword: e.target.value })} /></div>
      <div className="field"><label>New password</label>
        <input type="password" value={pass.newPassword} onChange={(e) => setPass({ ...pass, newPassword: e.target.value })} placeholder="At least 10 characters with letters and numbers" /></div>
      <div className="field"><label>Confirm new password</label>
        <input type="password" value={pass.confirmPassword} onChange={(e) => setPass({ ...pass, confirmPassword: e.target.value })} /></div>
      <button className="btn gold" onClick={() => run(async () => {
        if (pass.newPassword !== pass.confirmPassword) throw new Error("New password and confirmation do not match.");
        await api("changePassword", { currentPassword: pass.currentPassword, newPassword: pass.newPassword });
        setPass({ currentPassword: "", newPassword: "", confirmPassword: "" });
      }, "Admin password changed. Other sessions were signed out.")}>Change password</button>
    </div>
  );
}

function TotpAdmin({ data, run }: Any) {
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    if (!otpauth) { setQr(""); return; }
    QRCode.toDataURL(otpauth, { width: 220, margin: 2 }).then(setQr).catch(() => setQr(""));
  }, [otpauth]);
  const me = data.users.find((u: Any) => u.id === data.me?.id);
  return (
    <div>
      <p className="small muted">Current state: {me?.totpEnabled ? "enabled for this account" : "not enabled for this account"}.</p>
      {!me?.totpEnabled ? (
        <button className="btn light" onClick={async () => {
          try {
            const result = await api("setupTotp");
            setSecret(result.secret || "");
            setOtpauth(result.otpauth || "");
          } catch (e) { run(async () => { throw e; }, ""); }
        }}>Start authenticator setup</button>
      ) : null}
      {secret ? (
        <div style={{ marginTop: 14 }}>
          <p className="muted">Scan this QR code with your authenticator app, or add the secret key manually. Then enter the 6 digit code below to confirm.</p>
          {qr ? <img src={qr} alt="Authenticator setup QR code" width={220} height={220} style={{ borderRadius: 14, border: "1px solid var(--line)" }} /> : null}
          <div className="notice info" style={{ marginTop: 14 }}>
            Secret key for manual setup
            <div style={{ fontWeight: 800, wordBreak: "break-all", marginTop: 8 }}>{secret}</div>
          </div>
        </div>
      ) : null}
      <div className="field" style={{ marginTop: 14 }}><label>Authenticator code</label>
        <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6 digit code" /></div>
      <div className="row">
        {!me?.totpEnabled ? (
          <button className="btn" onClick={() => run(async () => { await api("confirmTotp", { code }); setSecret(""); setOtpauth(""); setCode(""); }, "Authenticator protection enabled for this admin account.")}>Confirm and enable</button>
        ) : (
          <button className="btn danger" onClick={() => run(async () => { await api("disableTotp", { code }); setCode(""); }, "Authenticator protection disabled for this admin account.")}>Disable with code</button>
        )}
      </div>
    </div>
  );
}

function OwnerReferralCard({ data, setMsg, plain }: Any) {
  const [copied, setCopied] = useState("");
  const owner = data.ownerReferral;
  if (!owner?.referralCode) return null;
  const link = `${typeof window !== "undefined" ? window.location.origin : ""}/register?ref=${owner.referralCode}`;
  function copy(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopied(label);
    if (setMsg) setMsg(label);
  }
  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <h3>Your first invitation code</h3>
      <p className="muted">
        This is the owner invitation code and the first code on the platform. Share the link with your first clients.
        They join under you as the root of the chain, and commission levels build from there.
      </p>
      <div className="row" style={{ marginBottom: 14 }}>
        <span className="badge goldb" style={{ fontSize: 16, padding: "8px 14px" }}>Code {owner.referralCode}</span>
        <button className="btn small" onClick={() => copy(owner.referralCode, "Owner invitation code copied.")}>Copy code</button>
      </div>
      <div className="field"><label>Owner invitation link</label>
        <input readOnly value={link} /></div>
      <div className="row">
        <button className="btn small gold" onClick={() => copy(link, "Owner invitation link copied.")}>Copy invitation link</button>
        {copied && plain ? <span className="small muted">{copied}</span> : null}
      </div>
    </div>
  );
}

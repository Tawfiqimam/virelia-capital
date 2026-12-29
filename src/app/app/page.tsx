"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowLeftRight, Bell, Briefcase, Coins, Gift, LayoutDashboard, LifeBuoy, ShieldCheck, Sparkles, TrendingUp, UserRound, Wallet } from "lucide-react";
import { api, AreaChart, BarChart, CheckoutPanel, CompanySlide, CountUp, fmtDate, fmtUsd, InvestBox, LogoMark, NetworkSelect, ProjectCard, Spark, type CheckoutData, type PublicProject } from "@/components/ui";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const TABS = ["Overview", "Invest", "Portfolio", "Exchange", "Wallet", "Smart Auto Invest", "Partnership", "Support", "Notifications", "Profile", "Security"];
const TAB_ICONS: Record<string, typeof LayoutDashboard> = {
  Overview: LayoutDashboard, Invest: TrendingUp, Portfolio: Briefcase, Exchange: ArrowLeftRight,
  Wallet: Wallet, "Smart Auto Invest": Sparkles, Partnership: Gift, Support: LifeBuoy,
  Notifications: Bell, Profile: UserRound, Security: ShieldCheck,
};

export default function ClientPanel() {
  const [data, setData] = useState<Any | null>(null);
  const [tab, setTab] = useState("Overview");
  const [msg, setMsg] = useState("");
  const [deposit, setDeposit] = useState("1000");
  const [depositNetwork, setDepositNetwork] = useState("BEP20");
  const [manualTx, setManualTx] = useState("");
  const [manualBusy, setManualBusy] = useState(false);
  const [manualSuccess, setManualSuccess] = useState<Any | null>(null);
  const [manualQr, setManualQr] = useState("");
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const [withdraw, setWithdraw] = useState("");
  const [network, setNetwork] = useState("USDT BEP20");
  const [withdrawWallet, setWithdrawWallet] = useState("");
  const [withdrawTotp, setWithdrawTotp] = useState("");
  const [withdrawEmailCode, setWithdrawEmailCode] = useState("");
  const [withdrawCooldown, setWithdrawCooldown] = useState(0);
  const [listPrice, setListPrice] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [purchaseFilter, setPurchaseFilter] = useState("all");
  const [nowTs, setNowTs] = useState(0);
  const [buySel, setBuySel] = useState<Any | null>(null);
  const [buyBusy, setBuyBusy] = useState(false);
  const [buyErr, setBuyErr] = useState("");
  const [showDirect, setShowDirect] = useState(false);
  const [success, setSuccess] = useState<Any | null>(null);
  const [sellSel, setSellSel] = useState<Any | null>(null);
  const [sellBusy, setSellBusy] = useState(false);
  const [sellErr, setSellErr] = useState("");
  const [sellSuccess, setSellSuccess] = useState<Any | null>(null);
  const [toast, setToast] = useState("");
  function copyReferral() {
    navigator.clipboard?.writeText(`${window.location.origin}/register?ref=${user.referralCode}`);
    setToast("Invitation link copied.");
    setTimeout(() => setToast(""), 2600);
  }
  async function confirmBuy() {
    if (!buySel) return;
    setBuyBusy(true); setBuyErr("");
    try {
      const d = await api("investBalance", { projectId: buySel.project.id, amountCents: buySel.amountCents, termMonths: buySel.termMonths });
      const maturity = new Date(); maturity.setMonth(maturity.getMonth() + buySel.termMonths);
      setSuccess({ name: buySel.project.name, amountCents: buySel.amountCents, maturityAt: d.maturityAt || maturity.toISOString() });
      setBuySel(null); setShowDirect(false);
      await load();
    } catch (e) { setBuyErr(e instanceof Error ? e.message : "Purchase could not complete."); }
    setBuyBusy(false);
  }
  async function confirmSell() {
    if (!sellSel) return;
    setSellBusy(true); setSellErr("");
    try {
      await api("exchangeList", { investmentId: sellSel.inv.id, priceCents: sellSel.priceCents });
      setSellSuccess({ name: projectName(sellSel.inv.projectId), priceCents: sellSel.priceCents });
      setSellSel(null);
      await load();
    } catch (e) { setSellErr(e instanceof Error ? e.message : "Listing could not complete."); }
    setSellBusy(false);
  }
  const load = useCallback(async () => {
    const res = await fetch("/api/state?scope=client");
    if (!res.ok) { window.location.href = "/login"; return; }
    setData(await res.json()); setNowTs(Date.now());
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const wantedTab = new URLSearchParams(window.location.search).get("tab");
    if (wantedTab && TABS.includes(wantedTab)) setTab(wantedTab);
    const paymentId = new URLSearchParams(window.location.search).get("payment");
    if (paymentId) {
      api("recheckPayment", { paymentId })
        .then((d) => { setMsg(d.status === "paid" ? "Payment confirmed. Your balance and investment are updated." : "Payment is still processing. Use recheck in the wallet after a short wait."); load(); })
        .catch(() => setMsg("Payment status could not be checked yet. Use recheck in the wallet."));
    }
  }, [load]);
  const withdrawCooling = withdrawCooldown > 0;
  useEffect(() => {
    if (!withdrawCooling) return;
    const timer = setInterval(() => setWithdrawCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [withdrawCooling]);
  const manualCfg = data?.manualDeposit || {};
  const manualAddress = depositNetwork === "TRC20" ? (manualCfg.trc20Address || "") : (manualCfg.bep20Address || "");
  useEffect(() => {
    if (depositNetwork === "BEP20" && !manualCfg.bep20Address && manualCfg.trc20Address) setDepositNetwork("TRC20");
    if (depositNetwork === "TRC20" && !manualCfg.trc20Address && manualCfg.bep20Address) setDepositNetwork("BEP20");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualCfg.bep20Address, manualCfg.trc20Address]);
  useEffect(() => {
    if (!manualAddress) { setManualQr(""); return; }
    QRCode.toDataURL(manualAddress, { width: 260, margin: 2 }).then(setManualQr).catch(() => setManualQr(""));
  }, [manualAddress]);
  useEffect(() => {
    if (data?.user?.walletAddress && !withdrawWallet) setWithdrawWallet(data.user.walletAddress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.user?.walletAddress]);
  const pub = data?.public;
  const user = data?.user;
  const investments: Any[] = data?.investments || [];
  const active = investments.filter((i) => i.status === "active");
  const invested = active.reduce((s, i) => s + i.amountCents, 0);
  const expected = active.reduce((s, i) => s + i.amountCents + i.expectedReturnCents, 0);
  const projectName = (id: string) => pub?.projects.find((p: Any) => p.id === id)?.name || "Project";
  const projectSector = (id: string) => pub?.projects.find((p: Any) => p.id === id)?.sector || "Other";
  const projectOf = (id: string) => pub?.projects.find((p: Any) => p.id === id);
  const purchased = investments.filter((i) => i.status !== "cancelled");
  const totalPurchased = purchased.reduce((sum, i) => sum + i.amountCents, 0);
  const matured = active.filter((i) => i.maturityAt <= new Date(nowTs || Date.now()).toISOString());
  const settled = investments.filter((i) => i.status === "settled");
  const initials = (user?.name || "Member").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase();
  const ledgerPoints = [...(data?.ledger || [])].reverse().slice(-14).map((l: Any) => l.balanceAfterCents / 100);
  const shownPurchases = purchased.filter((i) =>
    purchaseFilter === "all" ? true :
    purchaseFilter === "active" ? i.status === "active" && i.maturityAt > new Date(nowTs || Date.now()).toISOString() :
    purchaseFilter === "matured" ? i.status === "active" && i.maturityAt <= new Date(nowTs || Date.now()).toISOString() :
    i.status === "settled");
  const allocation = useMemo(() => {
    const map = new Map<string, number>();
    active.forEach((i) => map.set(projectSector(i.projectId), (map.get(projectSector(i.projectId)) || 0) + i.amountCents));
    return [...map.entries()].map(([label, value]) => ({ label, value }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  const cashflow = useMemo(() => {
    const months = Array.from({ length: 13 }, () => 0);
    active.forEach((i) => {
      const start = new Date(i.startAt).getTime();
      const end = new Date(i.maturityAt).getTime();
      const idx = Math.max(0, Math.min(12, Math.round((end - nowTs) / (30.44 * 864e5))));
      void start;
      months[idx] += (i.amountCents + i.expectedReturnCents) / 100;
    });
    let running = (user?.balanceCents || 0) / 100;
    return months.map((m) => (running += m));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
  if (!data || !user) return (
    <section className="section"><div className="wrap">
      <div className="skeleton" style={{ height: 54, maxWidth: 420, marginBottom: 20 }} />
      <div className="grid grid4">{[0,1,2,3].map((i) => <div className="skeleton" key={i} style={{ height: 120 }} />)}</div>
      <div className="skeleton" style={{ height: 260, marginTop: 20 }} />
      <div className="brandrow dark" style={{ marginTop: 16 }}><LogoMark size={40} /><span>Virelia Capital</span></div>
      <p className="muted" style={{ marginTop: 10 }}>Opening your premium client panel.</p><div className="grid grid3" style={{ marginTop: 20 }}>{[0,1,2].map((i) => <div className="skeleton" key={i} style={{ height: 180 }} />)}</div>
    </div></section>
  );
  const unread = (data.notifications || []).filter((n: Any) => !n.read).length;
  const teamCount = (data.teamCounts || []).reduce((a: number, b: number) => a + b, 0);
  const nearest = [...active].sort((a, b) => a.maturityAt.localeCompare(b.maturityAt))[0];
  const daysLeft = nearest ? Math.max(0, Math.ceil((new Date(nearest.maturityAt).getTime() - nowTs) / 864e5)) : null;
  const watchStocks = (pub?.stocks || []).filter((st: Any) => (user.watchlist || []).includes(st.id));
  const preferredSectors = [...new Set(active.map((i) => projectSector(i.projectId)))];
  const suggestions = (pub?.projects || []).filter((pr: Any) => pr.status === "open" &&
    (preferredSectors.includes(pr.sector) || user.balanceCents >= pr.minCents)).slice(0, 3);
  const searchResults = search.trim() ? [
    ...(pub?.projects || []).filter((pr: Any) => `${pr.name} ${pr.company} ${pr.sector} ${pr.country}`.toLowerCase().includes(search.toLowerCase()))
      .map((pr: Any) => ({ kind: "Project", label: pr.name, sub: `${pr.sector} ${pr.country}`, href: `/projects/${pr.id}` })),
    ...(pub?.stocks || []).filter((st: Any) => `${st.ticker} ${st.company} ${st.sector}`.toLowerCase().includes(search.toLowerCase()))
      .map((st: Any) => ({ kind: "Stock", label: `${st.ticker} ${st.company}`, sub: st.sector, href: "/market" })),
  ].slice(0, 6) : [];
  async function run(fn: () => Promise<unknown>, ok: string) {
    setMsg("");
    try { await fn(); setMsg(ok); await load(); }
    catch (e) { setMsg(e instanceof Error ? e.message : "Action failed."); }
  }
  return (
    <>
      <section className="panelhead cphead">
        <div className="wrap">
          <div className="cpprofile">
            <div className="cpavatar" aria-hidden>{initials}</div>
            <div className="cpwho">
              <div className="brandrow"><LogoMark size={36} /><span>Virelia Capital</span></div>
              <div className="eyebrow">Client Panel</div>
              <h1>{user.name}</h1>
              <p className="muted">{user.email}</p>
              <div className="row cpbadges">
                <span className="badge goldb">{user.clubTier}</span>
                <span className="badge">Account active</span>
                <span className="badge navyb">Member since {fmtDate(user.createdAt)}</span>
                <span className="badge navyb">Identity {user.kycStatus}</span>
                <span className="badge navyb">{data.rankingPosition ? `Ranking position ${data.rankingPosition}` : "Ranking starts with your first purchase"}</span>
                <span className={user.totpEnabled ? "badge" : "badge goldb"}>{user.totpEnabled ? "Authenticator on" : "Authenticator off"}</span>
              </div>
            </div>
            <div className="cpheadside">
              <button className="referchip" onClick={copyReferral} title="Copy invitation link">
                <span>Invitation</span><b>{user.referralCode}</b><span aria-hidden>⧉</span>
              </button>
              <button className="btn small ghost" onClick={() => run(async () => { await api("logout"); window.location.href = "/"; }, "Signed out.")}>Sign out</button>
            </div>
          </div>
        </div>
      </section>
      <section className="section panelpad" style={{ paddingTop: 34 }}>
        <div className="wrap">
          {msg ? <div className="notice info">{msg}</div> : null}
          <div className="tabs premiumtabs" role="tablist" aria-label="Client panel sections">
            {TABS.map((t) => {
              const Icon = TAB_ICONS[t] || Coins;
              return (
                <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "tab active" : "tab"} onClick={() => setTab(t)}>
                  <Icon size={16} aria-hidden />
                  <span>{t}{t === "Notifications" && unread ? ` (${unread})` : ""}</span>
                </button>
              );
            })}
          </div>

          <CompanySlide stocks={pub?.stocks || []} />
          {tab === "Overview" && (
            <>
              <div className="spread" style={{ marginBottom: 18 }}>
                <div>
                  <h2 style={{ marginBottom: 4 }}>Good to see you, {user.name.split(" ")[0]}</h2>
                  <p className="muted" style={{ margin: 0 }}>
                    Portfolio value {fmtUsd(user.balanceCents + invested)}. {user.clubTier}
                    {data.rankingPosition ? ` Ranking position ${data.rankingPosition}.` : " Your first paid investment places you in the Top Investors ranking."}
                  </p>
                </div>
                <div className="row">
                  <button className="btn" onClick={() => setTab("Invest")}>Invest</button>
                  <button className="btn light" onClick={() => setTab("Wallet")}>Wallet</button>
                  <button className="referchip" onClick={copyReferral}><span>Invitation</span><b>{user.referralCode}</b><span aria-hidden>⧉</span></button>
                </div>
              </div>
              <div className="cpbalance">
                <div>
                  <span className="small muted">Available balance</span>
                  <div className="cpbalnum"><CountUp value={user.balanceCents} money /></div>
                  <p className="muted" style={{ margin: 0 }}>Portfolio value {fmtUsd(user.balanceCents + invested)}. Purchased shares {fmtUsd(totalPurchased)} in total.</p>
                  <div className="row" style={{ marginTop: 16 }}>
                    <button className="btn" onClick={() => setTab("Invest")}>Buy shares</button>
                    <button className="btn light" onClick={() => setTab("Portfolio")}>View purchased shares</button>
                  </div>
                </div>
                <div className="cpbalchart">
                  <span className="small muted">Balance movement from your real ledger</span>
                  {ledgerPoints.length > 1 ? <Spark points={ledgerPoints} width={260} height={74} /> : <p className="muted">Your balance chart will grow with every deposit, purchase and commission.</p>}
                  <div className="cpminis">
                    <span><b>{active.length}</b> active purchases</span>
                    <span><b>{fmtUsd(expected)}</b> target value</span>
                    <span><b>{teamCount}</b> team members</span>
                  </div>
                </div>
              </div>
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="field" style={{ marginBottom: 0 }}>
                  <label>Search projects and stocks</label>
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by project, company, sector or ticker" />
                </div>
                {searchResults.map((r: Any) => (
                  <div className="spread" key={r.kind + r.label} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
                    <span><span className="badge navyb">{r.kind}</span> <b>{r.label}</b> <span className="small muted">{r.sub}</span></span>
                    <Link href={r.href} className="btn small light">Open</Link>
                  </div>
                ))}
                {search.trim() && !searchResults.length ? <p className="muted">Nothing matched your search. Try a sector such as Real Estate or a ticker such as AAPL.</p> : null}
              </div>
              <div className="grid grid4 cpstatsgrid">
                <div className="card cpstat"><div className="bigstat"><CountUp value={user.balanceCents + invested} money /></div><p className="muted">Portfolio value</p></div>
                <div className="card cpstat"><div className="bigstat"><CountUp value={user.balanceCents} money /></div><p className="muted">Available balance</p></div>
                <div className="card cpstat"><div className="bigstat"><CountUp value={totalPurchased} money /></div><p className="muted">Total purchased shares</p></div>
                <div className="card cpstat"><div className="bigstat"><CountUp value={expected} money /></div><p className="muted">Target value at maturity</p></div>
                <div className="card cpstat"><div className="bigstat"><CountUp value={data.totalCommissionCents || 0} money /></div><p className="muted">Commission earned</p></div>
                <div className="card cpstat"><div className="bigstat"><CountUp value={teamCount} /></div><p className="muted">Invitation team members</p></div>
                <div className="card cpstat"><div className="bigstat">{active.length}</div><p className="muted">Active purchased shares</p></div>
                <div className="card"><div className="bigstat">{daysLeft === null ? "Ready" : `${daysLeft} days`}</div>
                  <p className="muted">{nearest ? `Until ${projectName(nearest.projectId)} matures` : "Nearest maturity countdown"}</p></div>
              </div>
              {!user.totpEnabled ? (
                <div className="notice info" style={{ marginTop: 20 }}>
                  <b>Secure your account.</b> Enable authenticator protection to protect sign in and unlock withdrawals.
                  Withdrawals need both your authenticator code and a code sent to your email.
                  <div style={{ marginTop: 10 }}>
                    <button className="btn small gold" onClick={() => setTab("Security")}>Enable authenticator protection</button>
                  </div>
                </div>
              ) : null}
              <div className="card" style={{ marginTop: 20 }}>
                <div className="spread">
                  <h3 style={{ margin: 0 }}>{data.clubProgress?.currentTier} progress</h3>
                  <span className="badge goldb">{data.clubProgress?.percent || 0}%</span>
                </div>
                <div className="progressbar" style={{ margin: "14px 0" }}>
                  <span style={{ width: `${data.clubProgress?.percent || 0}%` }} />
                </div>
                <p className="muted" style={{ margin: 0 }}>
                  {data.clubProgress?.nextTier
                    ? `Invest ${fmtUsd(data.clubProgress.remainingCents)} more in total to reach ${data.clubProgress.nextTier}.`
                    : "You hold the highest membership on the platform."}
                </p>
              </div>
              <div className="grid grid2" style={{ marginTop: 20, alignItems: "start" }}>
                <div className="card">
                  <h3>Projected cashflow</h3>
                  <AreaChart points={cashflow} height={200} label="Balance plus target settlement value by maturity month. Target values are not guaranteed." />
                </div>
                <div className="card">
                  <h3>Allocation by sector</h3>
                  {allocation.length ? <BarChart items={allocation} /> : <p className="muted">Your sector allocation will appear here after your first investment.</p>}
                  <button className="btn" onClick={() => setTab("Invest")}>Invest now</button>
                </div>
              </div>
              <div className="grid grid2" style={{ marginTop: 20, alignItems: "start" }}>
                <div className="card">
                  <div className="spread"><h3 style={{ margin: 0 }}>Recent activity</h3>
                    <a className="btn small light" href="/api/statement">Download statement CSV</a></div>
                  {(data.ledger || []).length ? <div className="cptimeline">{data.ledger.slice(0, 6).map((l: Any) => (
                    <div className="cptlitem" key={l.id}>
                      <span className={l.amountCents >= 0 ? "cpdot up" : "cpdot down"} aria-hidden />
                      <span className="small"><b>{l.type.replace(/_/g, " ")}</b><br />{l.note}<br /><span className="muted">{fmtDate(l.createdAt)}</span></span>
                      <b className={l.amountCents >= 0 ? "up" : "down"}>{l.amountCents >= 0 ? "Credit " : "Debit "}{fmtUsd(l.amountCents)}</b>
                    </div>
                  ))}</div> : <p className="muted">Your deposits, investments and commissions will appear here. Start with a deposit or choose a project to invest.</p>}
                  <h3 style={{ marginTop: 22 }}>Notifications</h3>
                  {(data.notifications || []).length ? data.notifications.slice(0, 4).map((n: Any) => (
                    <p className="small muted" key={n.id}><b>{n.title}.</b> {n.body}</p>
                  )) : <p className="muted">Payment confirmations and settlement updates will appear here.</p>}
                </div>
                <div className="card">
                  <h3>Watchlist movement</h3>
                  {watchStocks.length ? watchStocks.map((st: Any) => (
                    <div className="spread" key={st.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                      <span><b>{st.ticker}</b> <span className="small muted">{st.company}</span></span>
                      <span>{fmtUsd(st.priceCents)} <b className={st.changePct >= 0 ? "up" : "down"}>{st.changePct >= 0 ? "up" : "down"} {Math.abs(st.changePct).toFixed(2)}%</b></span>
                    </div>
                  )) : <p className="muted">Save companies from the market terminal and their movement will appear here.</p>}
                  <Link href="/market" className="btn small light">Open market terminal</Link>
                  <h3 style={{ marginTop: 22 }}>Smart suggestions for you</h3>
                  {suggestions.length ? suggestions.map((pr: Any) => (
                    <div className="spread" key={pr.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                      <span><b>{pr.name}</b><br /><span className="small muted">{pr.sector} {pr.country} from {fmtUsd(pr.minCents)}</span></span>
                      <Link href={`/projects/${pr.id}`} className="btn small">View project</Link>
                    </div>
                  )) : <p className="muted">Open projects matched to your balance and preferred sectors will appear here.</p>}
                </div>
              </div>
              <div className="grid grid2" style={{ marginTop: 20, alignItems: "start" }}>
                <div className="card">
                  <h3>Top investors</h3>
                  {(data.topInvestors || []).length ? data.topInvestors.map((r: Any) => (
                    <div className="spread" key={r.rank} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}>
                      <span><b>{r.rank}. {r.displayName}</b> <span className="small muted">{r.tier}</span></span>
                      <b>{fmtUsd(r.totalCents)}</b>
                    </div>
                  )) : <p className="muted">Ranking begins with the first paid investment on the platform. Your paid investment places you here automatically.</p>}
                  <p className="small muted">Control your public ranking name or leave the ranking from the Profile tab.</p>
                </div>
                <div className="card">
                <h3>Upcoming maturities</h3>
                {active.length ? [...active].sort((a, b) => a.maturityAt.localeCompare(b.maturityAt)).slice(0, 5).map((i) => (
                  <div className="spread" key={i.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
                    <span><b>{projectName(i.projectId)}</b><br /><span className="small muted">Matures {fmtDate(i.maturityAt)}</span></span>
                    <span>{fmtUsd(i.amountCents)} target {fmtUsd(i.amountCents + i.expectedReturnCents)}</span>
                  </div>
                )) : <p className="muted">No active investments yet. Choose a project and a term from 1 month to 6 months to begin.</p>}
                </div>
              </div>
            </>
          )}

          {tab === "Invest" && (
            <>
              <div className="spread" style={{ marginBottom: 14 }}>
                <div>
                  <h2 style={{ marginBottom: 2 }}>Buy shares</h2>
                  <p className="muted" style={{ margin: 0 }}>Wallet balance <b>{fmtUsd(user.balanceCents)}</b>. Choose a share, amount and term, then buy from your balance.</p>
                </div>
                <button className="btn small light" onClick={() => setTab("Wallet")}>Open wallet</button>
              </div>
              <div className="compactgrid">
                {(pub.projects || []).filter((p: Any) => p.status === "open").map((p: Any) => (
                  <CompactShare key={p.id} p={p} balanceCents={user.balanceCents}
                    onBuy={(amountCents: number, termMonths: number) => { setBuyErr(""); setShowDirect(false); setBuySel({ project: p, amountCents, termMonths }); }} />
                ))}
              </div>
              {!(pub.projects || []).some((p: Any) => p.status === "open") ? (
                <div className="card"><h3>New projects are being prepared</h3><p className="muted">Open projects will appear here as soon as they are published.</p></div>
              ) : null}
            </>
          )}

          {tab === "Portfolio" && (
            <>
              <div className="grid grid2" style={{ alignItems: "start", marginBottom: 20 }}>
                <div className="card"><h3>Allocation by sector</h3>{allocation.length ? <BarChart items={allocation} /> : <p className="muted">No active allocation yet.</p>}</div>
                <div className="card"><h3>Maturity calendar</h3>
                  {active.length ? [...active].sort((a, b) => a.maturityAt.localeCompare(b.maturityAt)).map((i) => (
                    <div className="spread" key={i.id} style={{ padding: "8px 0" }}><span>{fmtDate(i.maturityAt)}</span><b>{projectName(i.projectId)}</b><span>{fmtUsd(i.amountCents + i.expectedReturnCents)}</span></div>
                  )) : <p className="muted">Maturity dates will appear here after you invest.</p>}
                </div>
              </div>
              <div className="spread" style={{ marginBottom: 16 }}>
                <div><h2 style={{ marginBottom: 4 }}>Purchased shares</h2>
                <p className="muted" style={{ margin: 0 }}>Total purchased {fmtUsd(totalPurchased)}. Active {active.length}. Matured {matured.length}. Settled {settled.length}.</p></div>
                <div className="row cpfilterrow">
                  {[["all", "All"], ["active", "Active"], ["matured", "Matured"], ["settled", "Settled"]].map(([key, label]) => (
                    <button key={key} className={purchaseFilter === key ? "chip active" : "chip"} onClick={() => setPurchaseFilter(key)}>{label}</button>
                  ))}
                </div>
              </div>
              {shownPurchases.length ? shownPurchases.map((i, idx) => {
                const total = new Date(i.maturityAt).getTime() - new Date(i.startAt).getTime();
                const done = Math.max(0, Math.min(100, ((nowTs - new Date(i.startAt).getTime()) / Math.max(1, total)) * 100));
                const per = Math.floor(i.expectedReturnCents / i.termMonths);
                const proj = projectOf(i.projectId);
                const left = Math.max(0, Math.ceil((new Date(i.maturityAt).getTime() - nowTs) / 864e5));
                return (
                  <div className="card cppurchase certcard" key={i.id} style={{ marginBottom: 16, animationDelay: `${Math.min(idx, 8) * 90}ms` }}>
                    {proj?.image ? (
                      <div className="cppurchaseimgwrap">
                        <img className="cppurchaseimg" src={proj.image} alt={proj.name} />
                        <span className="cppurchaseshine" aria-hidden />
                        <span className="cpdaysbadge">{i.status === "settled" ? "Settled" : `${left} days left`}</span>
                        <span className="certbadge" aria-hidden>Premium share</span>
                        <span className="certdepth" aria-hidden />
                      </div>
                    ) : null}
                    <div className="cppurchaseamounts">
                      <span><small>Amount purchased</small><b>{fmtUsd(i.amountCents)}</b></span>
                      <span><small>Target payout</small><b className="cptarget">{fmtUsd(i.amountCents + i.expectedReturnCents)}</b></span>
                      <span><small>Maturity</small><b>{fmtDate(i.maturityAt)}</b></span>
                    </div>
                    <div className="certrow">
                      <div className="certring" role="img" aria-label={`${done.toFixed(0)} percent of term complete`}>
                        <svg viewBox="0 0 64 64">
                          <circle className="certringtrack" cx="32" cy="32" r="27" />
                          <circle className="certringfill" cx="32" cy="32" r="27"
                            strokeDasharray={2 * Math.PI * 27}
                            strokeDashoffset={2 * Math.PI * 27 * (1 - (i.status === "active" ? done : 100) / 100)} />
                        </svg>
                        <b>{done.toFixed(0)}%</b><small>term</small>
                      </div>
                      <div>
                        <div className="eyebrow">Investment certificate</div>
                        <p className="muted small" style={{ margin: "2px 0 0" }}>Your share is active in a premium project. Track maturity and target payout here.</p>
                      </div>
                    </div>
                    <div className="spread">
                      <div><h3>{projectName(i.projectId)}</h3>
                        <p className="muted small">{proj?.company || ""} · {proj?.sector || ""} · {proj?.city ? `${proj.city}, ` : ""}{proj?.country || ""}</p>
                        <div className="cpfacts">
                          <span>Amount purchased <b>{fmtUsd(i.amountCents)}</b></span>
                          <span>Term <b>{i.termMonths} {i.termMonths === 1 ? "month" : "months"}</b></span>
                          <span>Started <b>{fmtDate(i.startAt)}</b></span>
                          <span>Maturity <b>{fmtDate(i.maturityAt)}</b></span>
                          <span>Days left <b>{i.status === "settled" ? "Settled" : left}</b></span>
                          <span>Target return <b>{i.targetReturnPct}%</b></span>
                          <span>Target payout <b>{fmtUsd(i.amountCents + i.expectedReturnCents)}</b></span>
                        </div></div>
                      <span className={i.status === "active" ? "badge" : "badge navyb"}>
                        {i.status === "active" && i.maturityAt <= new Date().toISOString() ? "Awaiting settlement" : i.status}
                      </span>
                    </div>
                    <div className="progress"><i style={{ width: `${i.status === "active" ? done : 100}%` }} /></div>
                    <div className="spread small muted"><span>{done.toFixed(0)}% of term complete</span>
                      <span>Target value {fmtUsd(i.amountCents + i.expectedReturnCents)}{i.status === "settled" ? ` Paid ${fmtUsd(i.payoutCents)}` : ""}</span></div>
                    <div className="profitbox">
                      <div className="profithead"><span>Target profit <b>{fmtUsd(i.expectedReturnCents)}</b></span>
                        <span className="badge goldb">{i.profitMovedAt ? "In wallet" : nowTs >= new Date(i.profitUnlockAt || i.startAt).getTime() ? "Unlocked" : `Unlocks ${fmtDate(i.profitUnlockAt || i.startAt)}`}</span></div>
                      <div className="marketchart" aria-hidden><Spark points={[100, 102, 101, 104, 103, 100 + i.targetReturnPct]} width={520} height={54} /></div>
                      <div className="progress profitprogress"><i style={{ width: `${Math.max(0, Math.min(100, ((nowTs - new Date(i.startAt).getTime()) / Math.max(1, new Date(i.profitUnlockAt || i.startAt).getTime() - new Date(i.startAt).getTime())) * 100))}%` }} /></div>
                      {i.status === "active" && !i.profitMovedAt ? (
                        <button className="btn gold small" disabled={nowTs < new Date(i.profitUnlockAt || i.startAt).getTime()}
                          onClick={() => run(() => api("moveProfit", { investmentId: i.id }), "Target profit moved to your wallet.")}>
                          {nowTs >= new Date(i.profitUnlockAt || i.startAt).getTime() ? `Move ${fmtUsd(i.expectedReturnCents)} profit to wallet` : "Profit locked"}
                        </button>
                      ) : i.profitMovedAt ? <span className="small muted">Profit moved {fmtDate(i.profitMovedAt)}. Principal stays until maturity.</span> : null}
                    </div>
                    <details style={{ marginTop: 12 }}>
                      <summary style={{ fontWeight: 800, cursor: "pointer" }}>Expected monthly breakdown</summary>
                      <div className="tablewrap" style={{ marginTop: 10 }}>
                        <table style={{ minWidth: 0 }}>
                          <thead><tr><th>Month</th><th>Expected return share</th></tr></thead>
                          <tbody>{Array.from({ length: i.termMonths }, (_, m) => (
                            <tr key={m}><td>Month {m + 1}</td><td>{fmtUsd(m === i.termMonths - 1 ? i.expectedReturnCents - per * (i.termMonths - 1) : per)}</td></tr>
                          ))}</tbody>
                        </table>
                      </div>
                      <p className="small muted">Monthly shares are an expected breakdown of the target return. Settlement is approved at maturity and returns are not guaranteed.</p>
                    </details>
                  </div>
                );
              }) : <div className="card"><h3>No purchased shares in this view</h3><p className="muted">Browse open projects and your purchase will appear here with amount, term, maturity countdown and target payout.</p><button className="btn" onClick={() => setTab("Invest")}>Browse projects</button></div>}
            </>
          )}

          {tab === "Exchange" && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h3>List an active investment for transfer</h3>
                <p className="muted">Another client can buy your position from balance. Ownership moves only after team review, and the sale amount is then credited to you.</p>
                {active.length ? (
                  <div className="sellgrid">
                    {active.map((i, idx) => {
                      const proj = projectOf(i.projectId);
                      const left = Math.max(0, Math.ceil((new Date(i.maturityAt).getTime() - nowTs) / 864e5));
                      return (
                        <div className="sellcard" key={i.id} style={{ animationDelay: `${Math.min(idx, 8) * 90}ms` }}>
                          {proj?.image ? <div className="sellimgwrap"><img src={proj.image} alt={proj.name} /><span className="cppurchaseshine" aria-hidden /><span className="certbadge">Premium share</span></div> : null}
                          <b>{projectName(i.projectId)}</b>
                          <span className="small muted">{proj?.company || ""} {proj?.sector || ""}</span>
                          <div className="sellfacts">
                            <span><small>Purchased</small><b>{fmtUsd(i.amountCents)}</b></span>
                            <span><small>Target payout</small><b>{fmtUsd(i.amountCents + i.expectedReturnCents)}</b></span>
                            <span><small>Maturity</small><b>{fmtDate(i.maturityAt)}</b></span>
                            <span><small>Days left</small><b>{left}</b></span>
                          </div>
                          <div className="row" style={{ marginTop: 12 }}>
                            <input style={{ width: 130 }} type="number" min="1" placeholder="Price USD" aria-label="Sell price in USD"
                              value={listPrice[i.id] || ""} onChange={(e) => setListPrice({ ...listPrice, [i.id]: e.target.value })} />
                            <button className="btn small gold" disabled={!Number(listPrice[i.id])}
                              onClick={() => { setSellErr(""); setSellSel({ inv: i, priceCents: Math.round(Number(listPrice[i.id] || 0) * 100) }); }}>
                              Sell share
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : <p className="muted">You need an active investment before you can list a transfer.</p>}
              </div>
              <h2 style={{ fontSize: 26 }}>Open Exchange listings</h2>
              <div className="grid grid3">
                {(data.exchange || []).filter((e: Any) => e.status === "listed").map((e: Any) => {
                  const inv = investments.find((i) => i.id === e.investmentId);
                  return (
                    <div className="card sellcard listingcard" key={e.id}>
                      <h3>{inv ? projectName(inv.projectId) : "Investment transfer"}</h3>
                      <p className="muted">Transfer price <b>{fmtUsd(e.priceCents)}</b></p>
                      {e.sellerId === user.id
                        ? <button className="btn small light" onClick={() => run(() => api("exchangeCancel", { listingId: e.id }), "Listing cancelled.")}>Cancel my listing</button>
                        : <button className="btn small gold" onClick={() => run(() => api("exchangeBuy", { listingId: e.id }), "Payment held. Ownership moves after team review.")}>Buy from balance</button>}
                    </div>
                  );
                })}
              </div>
              {!(data.exchange || []).some((e: Any) => e.status === "listed") ? <div className="card"><p className="muted">No open transfer listings right now. Listings from other clients will appear here.</p></div> : null}
              {(data.exchange || []).filter((e: Any) => e.sellerId === user.id || e.buyerId === user.id).length ? (
                <div className="card" style={{ marginTop: 20 }}><h3>Your Exchange activity</h3>
                  {(data.exchange || []).filter((e: Any) => e.sellerId === user.id || e.buyerId === user.id).map((e: Any) => (
                    <div className="spread" key={e.id} style={{ padding: "8px 0" }}><span>{fmtUsd(e.priceCents)}</span><span className="badge navyb">{e.status.replace(/_/g, " ")}</span><span className="small muted">{fmtDate(e.createdAt)}</span></div>
                  ))}
                </div>
              ) : null}
            </>
          )}

          {tab === "Wallet" && (
            <>
              <div className="grid grid2" style={{ alignItems: "start" }}>
                <div className="card manualdeposit">
                  <h3>Wallet deposit</h3>
                  <p className="muted">Balance {fmtUsd(user.balanceCents)}. Minimum deposit {fmtUsd(pub.settings.minDepositCents)}. Send USDT to the deposit address for your chosen network, then submit the amount and transaction hash. Approved deposits add directly to your wallet balance, ready to buy shares.</p>
                  {manualCfg.instructions ? <p className="small muted">{manualCfg.instructions}</p> : null}
                  <NetworkSelect network={depositNetwork} setNetwork={setDepositNetwork}
                    enableBep20={Boolean(manualCfg.bep20Address) || pub.settings.gatewayConfigured}
                    enableTrc20={Boolean(manualCfg.trc20Address) || pub.settings.gatewayConfigured} />
                  {manualAddress ? (
                    <div className="manualaddress">
                      {manualQr ? <img src={manualQr} alt={`USDT ${depositNetwork} deposit QR code`} width={190} height={190} /> : null}
                      <div className="field" style={{ flex: 1 }}>
                        <label>USDT {depositNetwork} deposit address</label>
                        <input readOnly value={manualAddress} onFocus={(e) => e.target.select()} />
                        <span className="small muted">Send only USDT on the {depositNetwork} network to this address. Sending on the wrong network can lose your funds permanently.</span>
                        <div className="row" style={{ marginTop: 10 }}>
                          <button className="btn small" onClick={() => { navigator.clipboard?.writeText(manualAddress); setToast("Deposit address copied."); setTimeout(() => setToast(""), 2600); }}>Copy address</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="notice info">Manual deposit on USDT {depositNetwork} is not open yet. {manualCfg.bep20Address || manualCfg.trc20Address ? "Please choose the other network." : "Please contact support for deposit help."}</div>
                  )}
                  <div className="field"><label>Amount sent in USD</label><input type="number" min="1" value={deposit} onChange={(e) => setDeposit(e.target.value)} /></div>
                  <div className="field"><label>Transaction hash</label>
                    <input value={manualTx} onChange={(e) => setManualTx(e.target.value.trim())}
                      placeholder={depositNetwork === "TRC20" ? "Paste the 64 character transaction hash" : "Paste the transaction hash starting with 0x"}
                      autoComplete="off" spellCheck={false} />
                    <span className="small muted">Each transaction hash can be submitted once only. Your balance is credited after our team confirms the transfer.</span></div>
                  <button className="btn gold" style={{ width: "100%" }} disabled={!manualAddress || manualBusy}
                    onClick={async () => {
                      setManualBusy(true); setMsg("");
                      try {
                        await api("manualDepositSubmit", {
                          amountCents: Math.round(Number(deposit || 0) * 100),
                          network: depositNetwork, txHash: manualTx,
                        });
                        setManualSuccess({ amountCents: Math.round(Number(deposit || 0) * 100), network: depositNetwork });
                        setManualTx("");
                        await load();
                      } catch (e) { setMsg(e instanceof Error ? e.message : "Deposit request could not be submitted."); }
                      setManualBusy(false);
                    }}>
                    {manualBusy ? "Submitting deposit request" : "Submit deposit for approval"}
                  </button>
                  {manualSuccess ? (
                    <div className="manualsuccess" role="status">
                      <span className="successringwrap" aria-hidden>
                        <span className="successring"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg></span>
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                          <span key={i} className="goldparticle" style={{ "--dx": `${Math.cos(i * 0.785) * 64}px`, "--dy": `${Math.sin(i * 0.785) * 64}px` } as Any} />
                        ))}
                      </span>
                      <div>
                        <b>Deposit request received</b>
                        <p className="small muted" style={{ margin: "4px 0 0" }}>
                          {fmtUsd(manualSuccess.amountCents)} on USDT {manualSuccess.network} is pending confirmation.
                          Your wallet balance is credited after approval, then you can buy shares from balance.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {pub.settings.gatewayConfigured ? (
                    <div style={{ marginTop: 20 }}>
                      <p className="small muted">Prefer instant checkout? Pay through the secure gateway instead.</p>
                      <button className="btn light" onClick={async () => {
                        try {
                          const d = await api("createPayment", { kind: "deposit", amountCents: Math.round(Number(deposit || 0) * 100), network: depositNetwork });
                          if (d.mode === "hosted" && d.paymentUrl) { window.location.href = d.paymentUrl; return; }
                          setCheckout(d);
                        } catch (e) { setMsg(e instanceof Error ? e.message : "Deposit could not start."); }
                      }}>Pay USDT {depositNetwork} with OxaPay</button>
                      {checkout ? <CheckoutPanel checkout={checkout} onPaid={load} /> : null}
                    </div>
                  ) : null}
                  <h3 style={{ marginTop: 26 }}>Deposit history</h3>
                  {(data.manualDeposits || []).length ? data.manualDeposits.map((d: Any) => (
                    <div key={d.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                      <div className="spread">
                        <span><b>{fmtUsd(d.amountCents)}</b> manual deposit<br />
                          <span className="small muted">{fmtDate(d.createdAt)} USDT {d.network}</span></span>
                        <span className={d.status === "approved" ? "badge" : d.status === "rejected" ? "badge redb" : "badge goldb"}>{d.status}</span>
                      </div>
                      <p className="small muted" style={{ wordBreak: "break-all", margin: "4px 0 0" }}>Transaction {d.txHash}</p>
                      {d.status === "rejected" && d.note ? <p className="small" style={{ margin: "4px 0 0" }}>Reason: {d.note}</p> : null}
                      {d.status === "pending" ? <p className="small muted" style={{ margin: "4px 0 0" }}>Waiting for confirmation. Balance is credited after approval.</p> : null}
                    </div>
                  )) : <p className="muted">Your manual deposits will appear here with pending, approved or rejected status.</p>}
                  {(data.payments || []).length ? (
                    <>
                      <h3 style={{ marginTop: 26 }}>Gateway payments</h3>
                      {data.payments.map((p: Any) => (
                        <div className="spread" key={p.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                          <span>{p.kind} {fmtUsd(p.amountCents)}<br /><span className="small muted">{fmtDate(p.createdAt)} USDT {p.network}{p.address ? ` ${p.address}` : ""}</span></span>
                          <span className="row"><span className="badge navyb">{p.status}</span>
                            {p.status !== "paid" && pub.settings.gatewayConfigured ? <button className="btn small light" onClick={() => run(() => api("recheckPayment", { paymentId: p.id }), "Payment status checked.")}>Recheck</button> : null}
                          </span>
                        </div>
                      ))}
                    </>
                  ) : null}
                </div>
                <div className="card">
                  <h3>Request withdrawal</h3>
                  <p className="muted">Minimum {fmtUsd(pub.settings.minWithdrawCents)}. Fee {pub.settings.withdrawFeePct}%. {pub.settings.emailVerificationEnabled ? "For your security, every withdrawal needs your authenticator code and a code sent to your email." : "For your security, every withdrawal needs your authenticator code."} Our team reviews and completes it manually.</p>
                  {!user.totpEnabled ? (
                    <div className="notice info">
                      Authenticator protection is not enabled on your account, so withdrawals are locked.
                      <div style={{ marginTop: 10 }}>
                        <button className="btn small gold" onClick={() => setTab("Security")}>Enable authenticator protection</button>
                      </div>
                    </div>
                  ) : null}
                  {pub.settings.emailVerificationEnabled && pub.settings.emailConfigured === false ? (
                    <div className="notice info">Withdrawal email verification is not configured yet. Please contact support.</div>
                  ) : null}
                  <div className="field"><label>Amount in USD</label><input type="number" min="1" value={withdraw} onChange={(e) => setWithdraw(e.target.value)} /></div>
                  <div className="field"><label>Network</label>
                    <select value={network} onChange={(e) => setNetwork(e.target.value)}>
                      <option>USDT BEP20</option><option>USDT TRC20</option>
                    </select></div>
                  <div className="field"><label>Wallet address</label>
                    <input value={withdrawWallet} onChange={(e) => setWithdrawWallet(e.target.value)} placeholder="Your USDT wallet address" />
                    <span className="small muted">Check the address and network carefully. Withdrawals are paid to this address after team review.</span></div>
                  <div className="formgrid">
                    <div className="field"><label>Authenticator code</label>
                      <input inputMode="numeric" autoComplete="one-time-code" value={withdrawTotp}
                        onChange={(e) => setWithdrawTotp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 digit code" /></div>
                    {pub.settings.emailVerificationEnabled ? (
                      <div className="field"><label>Email code</label>
                        <input inputMode="numeric" autoComplete="one-time-code" value={withdrawEmailCode}
                          onChange={(e) => setWithdrawEmailCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 digit code" /></div>
                    ) : null}
                  </div>
                  <div className="row">
                    {pub.settings.emailVerificationEnabled ? (
                    <button className="btn light" disabled={!user.totpEnabled || withdrawCooldown > 0 || pub.settings.emailConfigured === false}
                      onClick={async () => {
                        try {
                          await api("withdrawCodeRequest");
                          setWithdrawCooldown(60);
                          setMsg(`A 6 digit withdrawal code was sent to ${user.email}. The code expires in 10 minutes.`);
                        } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be sent."); }
                      }}>
                      {withdrawCooldown > 0 ? `Resend email code in ${withdrawCooldown} seconds` : "Email me a withdrawal code"}
                    </button>
                    ) : null}
                    <button className="btn" disabled={!user.totpEnabled}
                      onClick={() => run(async () => {
                        await api("withdrawRequest", {
                          amountCents: Math.round(Number(withdraw || 0) * 100), network,
                          walletAddress: withdrawWallet, totpCode: withdrawTotp, emailCode: withdrawEmailCode,
                        });
                        setWithdrawTotp(""); setWithdrawEmailCode("");
                      }, "Withdrawal verified and sent for team review.")}>Verify and request withdrawal</button>
                  </div>
                  <h3 style={{ marginTop: 26 }}>Withdrawal history</h3>
                  {(data.withdrawals || []).length ? data.withdrawals.map((w: Any) => (
                    <div key={w.id} style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                      <div className="spread"><span>{fmtUsd(w.amountCents)} fee {fmtUsd(w.feeCents)}</span><span className="badge navyb">{w.status}</span></div>
                      <p className="small muted">{fmtDate(w.createdAt)} {w.network}{w.txHash ? ` Transaction ${w.txHash}` : ""}</p>
                    </div>
                  )) : <p className="muted">No withdrawal requests yet.</p>}
                </div>
              </div>
              <div className="card" style={{ marginTop: 20 }}>
                <h3>Ledger</h3>
                <div className="tablewrap">
                  <table>
                    <thead><tr><th>Date</th><th>Type</th><th>Note</th><th>Movement</th><th>Balance after</th></tr></thead>
                    <tbody>
                      {(data.ledger || []).map((l: Any) => (
                        <tr key={l.id}><td>{fmtDate(l.createdAt)}</td><td>{l.type.replace(/_/g, " ")}</td><td>{l.note}</td>
                          <td className={l.amountCents >= 0 ? "up" : "down"}>{l.amountCents >= 0 ? "Credit " : "Debit "}{fmtUsd(l.amountCents)}</td>
                          <td>{fmtUsd(l.balanceAfterCents)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!(data.ledger || []).length ? <p className="muted">Every balance movement will be recorded here.</p> : null}
              </div>
            </>
          )}

          {tab === "Smart Auto Invest" && <AutoInvest user={user} projects={pub.projects || []} onSave={load} setMsg={setMsg} />}

          {tab === "Partnership" && (
            <>
              <div className="card" style={{ marginBottom: 20 }}>
                <h3>Invitation and partnership</h3>
                <p className="muted">Direct invited members only. One layer. You earn {pub.settings.invitationPartnershipPct ?? 8}% on approved deposits and activated share purchases.
                  {pub.settings.referralEnabled ? "" : " Partnership is currently switched off."}</p>
                <div className="row">
                  <button className="referchip" onClick={copyReferral}><span>Invitation</span><b>{user.referralCode}</b><span aria-hidden>⧉</span></button>
                  <span className="badge goldb">Code {user.referralCode}</span>
                  <span className="badge">{user.clubTier}</span>
                  {data.upline ? <span className="badge navyb">Invited by {data.upline.name} code {data.upline.referralCode}</span> : <span className="badge navyb">You joined directly.</span>}
                </div>
                <div className="grid grid3" style={{ marginTop: 20 }}>
                  <div className="statbox"><b>{data.teamCounts?.[0] || 0}</b><span>Direct invited members</span></div>
                  <div className="statbox"><b>{pub.settings.invitationPartnershipPct ?? 8}%</b><span>Partnership percentage</span></div>
                  <div className="statbox"><b>{fmtUsd(data.totalCommissionCents || 0)}</b><span>Total commission earned</span></div>
                </div>
              </div>
              <div className="grid grid2" style={{ alignItems: "start" }}>
                <div className="card">
                  <h3>Direct invited members</h3>
                  {(data.team || []).length ? (data.team || []).map((n: Any) => <TeamNode key={n.id} node={n} level={1} />)
                    : <p className="muted">Direct invited members appear here.</p>}
                </div>
                <div className="card">
                  <h3>Commission history</h3>
                  {(data.commissions || []).length ? data.commissions.map((c: Any) => (
                    <div key={c.id} style={{ padding: "11px 0", borderBottom: "1px solid var(--line)" }}>
                      <div className="spread"><b>{fmtUsd(c.amountCents)}</b><span className="badge navyb">Direct partnership at {c.ratePct}%</span></div>
                      <p className="small muted" style={{ marginBottom: 0 }}>
                        From {c.sourceEmail}. {c.sourceKind === "deposit" ? "Approved deposit" : "Share purchase"}. {fmtDate(c.createdAt)}. Status {c.status}.
                      </p>
                    </div>
                  )) : <p className="muted">Partnership credits appear here.</p>}
                </div>
              </div>
            </>
          )}

          {tab === "Support" && <SupportPanel data={data} run={run} />}
          {tab === "Notifications" && (
            <div className="card">
              <div className="spread"><h3>Notifications centre</h3>
                <button className="btn small light" onClick={() => run(() => api("markNotificationsRead"), "All notifications marked as read.")}>Mark all read</button></div>
              {(data.notifications || []).length ? data.notifications.map((n: Any) => (
                <div key={n.id} style={{ padding: "13px 0", borderBottom: "1px solid var(--line)", opacity: n.read ? 0.72 : 1 }}>
                  <div className="spread"><b>{n.title}</b><span className="small muted">{fmtDate(n.createdAt)}</span></div>
                  <p className="muted" style={{ marginBottom: 0 }}>{n.body}</p>
                </div>
              )) : <p className="muted">Investment, payment and settlement updates will appear here.</p>}
            </div>
          )}

          {tab === "Profile" && <Profile user={user} data={data} onSave={load} setMsg={setMsg} />}
          {tab === "Security" && <SecurityPanel user={user} trustedDeviceCount={data.trustedDeviceCount || 0} onSave={load} setMsg={setMsg} />}
                {buySel ? (
        <div className="sheetback" role="dialog" aria-modal="true" aria-label="Confirm purchase" onClick={() => !buyBusy && setBuySel(null)}>
          <div className="buysheet" onClick={(e) => e.stopPropagation()}>
            <div className="spread"><h3 style={{ margin: 0 }}>Confirm purchase</h3>
              <button className="btn small light" onClick={() => setBuySel(null)}>Close</button></div>
            <p className="muted" style={{ margin: "6px 0 14px" }}>{buySel.project.name}. {buySel.project.sector}. {buySel.project.country}.</p>
            {(() => {
              const pct = buySel.project.returnsByTerm[String(buySel.termMonths)] ?? 0;
              const target = buySel.amountCents + Math.round((buySel.amountCents * pct) / 100);
              const enough = user.balanceCents >= buySel.amountCents;
              const short = buySel.amountCents - user.balanceCents;
              return (<>
                <div className="buyrows">
                  <span>Amount<b>{fmtUsd(buySel.amountCents)}</b></span>
                  <span>Term<b>{buySel.termMonths} {buySel.termMonths === 1 ? "month" : "months"}</b></span>
                  <span>Target return<b>{pct}%</b></span>
                  <span>Target payout<b>{fmtUsd(target)}</b></span>
                  <span>Wallet balance<b>{fmtUsd(user.balanceCents)}</b></span>
                  <span>Balance after<b>{fmtUsd(Math.max(0, user.balanceCents - buySel.amountCents))}</b></span>
                </div>
                <p className="small muted">Target return is an objective for the term. It is not guaranteed and capital is at risk.</p>
                {buyErr ? <div className="notice bad">{buyErr}</div> : null}
                {enough ? (
                  <button className="btn gold buyconfirm" disabled={buyBusy} onClick={confirmBuy}>
                    {buyBusy ? "Buying your share" : `Buy now from wallet balance`}
                  </button>
                ) : (<>
                  <div className="notice info">Your wallet is short by <b>{fmtUsd(short)}</b> for this purchase. Add funds in your wallet, then buy from balance.</div>
                  <button className="btn gold buyconfirm" onClick={() => { setBuySel(null); setTab("Wallet"); }}>Go to wallet deposit</button>
                </>)}
                {pub.settings.gatewayConfigured ? (
                  <button className="btn small light" style={{ marginTop: 10 }} onClick={() => setShowDirect((v) => !v)}>
                    {showDirect ? "Hide direct checkout" : "Pay directly instead"}
                  </button>
                ) : null}
                {pub.settings.gatewayConfigured && showDirect ? <div style={{ marginTop: 12 }}>
                  <InvestBox project={buySel.project as PublicProject} gatewayConfigured={pub.settings.gatewayConfigured} balanceCents={user.balanceCents} onDone={load} enableBep20={pub.settings.enableBep20} enableTrc20={pub.settings.enableTrc20} />
                </div> : null}
              </>);
            })()}
          </div>
        </div>
      ) : null}
      {success ? (
        <div className="sheetback" role="dialog" aria-modal="true" aria-label="Purchase successful">
          <div className="buysheet successsheet">
            <div className="successring" aria-hidden>
              <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg>
              {[0,1,2,3,4,5,6,7].map((i) => <i key={i} className={`goldparticle gp${i}`} />)}
            </div>
            <h3>Share purchased</h3>
            <p className="muted">{fmtUsd(success.amountCents)} in {success.name}. Maturity {fmtDate(success.maturityAt)}. Wallet balance is now {fmtUsd(user.balanceCents)}.</p>
            <button className="btn gold buyconfirm" onClick={() => { setSuccess(null); setTab("Portfolio"); }}>View in portfolio</button>
            <button className="btn small light" style={{ marginTop: 10 }} onClick={() => setSuccess(null)}>Keep browsing shares</button>
          </div>
        </div>
      ) : null}
      {sellSel ? (
        <div className="sheetback" role="dialog" aria-modal="true" aria-label="Confirm sell listing">
          <div className="buysheet sellsheet">
            <div className="eyebrow">Sell your share</div>
            <h3>{projectName(sellSel.inv.projectId)}</h3>
            <div className="buyconfirmbox">
              <div className="spread"><span>Purchased amount</span><b>{fmtUsd(sellSel.inv.amountCents)}</b></div>
              <div className="spread"><span>Target payout</span><b>{fmtUsd(sellSel.inv.amountCents + sellSel.inv.expectedReturnCents)}</b></div>
              <div className="spread"><span>Term</span><b>{sellSel.inv.termMonths} {sellSel.inv.termMonths === 1 ? "month" : "months"}</b></div>
              <div className="spread"><span>Maturity</span><b>{fmtDate(sellSel.inv.maturityAt)}</b></div>
              <div className="spread"><span>Your sell price</span><b>{fmtUsd(sellSel.priceCents)}</b></div>
            </div>
            <p className="small muted" style={{ marginTop: 12 }}>Another client can buy your position from balance. Ownership moves only after team review, and the sale amount is then credited to your wallet.</p>
            {sellErr ? <div className="notice bad">{sellErr}</div> : null}
            <button className="btn gold buyconfirm" disabled={sellBusy} onClick={confirmSell}>
              {sellBusy ? "Listing your share" : "Confirm sell listing"}
            </button>
            <button className="btn small light" style={{ marginTop: 10 }} onClick={() => setSellSel(null)}>Keep my share</button>
          </div>
        </div>
      ) : null}
      {sellSuccess ? (
        <div className="sheetback" role="dialog" aria-modal="true" aria-label="Share listed for sell">
          <div className="buysheet successsheet">
            <div className="successring" aria-hidden>
              <svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24" /><path d="M14 27l8 8 16-17" /></svg>
              {[0,1,2,3,4,5,6,7].map((i) => <i key={i} className={`goldparticle gp${i}`} />)}
            </div>
            <h3>Share listed for sell</h3>
            <p className="muted">{sellSuccess.name} is now listed at {fmtUsd(sellSuccess.priceCents)}. Status stays visible in your Exchange activity.</p>
            <button className="btn gold buyconfirm" onClick={() => setSellSuccess(null)}>View Exchange</button>
          </div>
        </div>
      ) : null}
      {toast ? <div className="smarttoast" role="status">{toast}</div> : null}

        </div>
      </section>
    </>
  );
}

function AutoInvest({ user, projects, onSave, setMsg }: Any) {
  const rule = user.autoInvest || {};
  const [enabled, setEnabled] = useState(Boolean(rule.enabled));
  const [amount, setAmount] = useState(String((rule.amountCents || 10000) / 100));
  const [termMonths, setTermMonths] = useState(rule.termMonths || 1);
  const [sector, setSector] = useState(rule.sector || "");
  const [maxRisk, setMaxRisk] = useState(rule.maxRisk || "Medium");
  const [consent, setConsent] = useState(false);
  const sectors: string[] = [...new Set<string>((projects || []).map((p: Any) => p.sector as string))];
  async function save() {
    try {
      const d = await api("autoInvestSave", { enabled, amountCents: Math.round(Number(amount || 0) * 100), termMonths, sector, maxRisk, consent });
      setMsg(d.autoInvestRan ? "Smart Auto Invest found a matching project and invested. Check your portfolio and notifications."
        : enabled ? "Smart Auto Invest is active. It will run when your balance and a matching open project are ready."
        : "Smart Auto Invest is paused.");
      await onSave();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Rule could not be saved."); }
  }
  return (
    <div className="card" style={{ maxWidth: 760 }}>
      <h3>Smart Auto Invest</h3>
      <p className="muted">
        Set the amount, term, sector and maximum risk you accept. When your balance covers the amount and a matching open project exists, the system creates the investment and notifies you at once. Nothing runs without your consent and you can pause the rule at any time.
      </p>
      <div className="formgrid">
        <div className="field"><label>Amount in USD</label><input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        <div className="field"><label>Term</label>
          <select value={termMonths} onChange={(e) => setTermMonths(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((t) => <option key={t} value={t}>{t} {t === 1 ? "month" : "months"}</option>)}
          </select></div>
        <div className="field"><label>Sector preference</label>
          <select value={sector} onChange={(e) => setSector(e.target.value)}>
            <option value="">Any sector</option>{sectors.map((s: string) => <option key={s}>{s}</option>)}
          </select></div>
        <div className="field"><label>Maximum risk</label>
          <select value={maxRisk} onChange={(e) => setMaxRisk(e.target.value)}><option>Low</option><option>Medium</option><option>High</option></select></div>
      </div>
      <label style={{ display: "flex", gap: 10, fontWeight: 500 }}>
        <input type="checkbox" style={{ width: "auto" }} checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <span>Enable Smart Auto Invest under this rule</span>
      </label>
      {enabled ? (
        <label style={{ display: "flex", gap: 10, fontWeight: 500, marginTop: 10 }}>
          <input type="checkbox" style={{ width: "auto" }} checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>I consent to automatic investment from my balance under this rule and understand target returns are not guaranteed.</span>
        </label>
      ) : null}
      <button className="btn gold" style={{ marginTop: 18 }} onClick={save}>Save rule</button>
      <p className="small muted">Current status: {rule.enabled ? "active" : "paused"}.</p>
    </div>
  );
}

function Profile({ user, data, onSave, setMsg }: Any) {
  const [pass, setPass] = useState({ currentPassword: "", newPassword: "" });
  const [form, setForm] = useState({
    name: user.name || "", country: user.country || "", phone: user.phone || "",
    walletAddress: user.walletAddress || "", idNumber: user.idNumber || "",
    rankingDisplay: user.rankingDisplay || "name", rankingOptOut: Boolean(user.rankingOptOut),
  });
  const set = (k: string, v: unknown) => setForm({ ...form, [k]: v });
  async function save(submitKyc: boolean) {
    try {
      await api("updateProfile", { ...form, submitKyc });
      setMsg(submitKyc ? "Profile saved and identity verification submitted for team review." : "Profile saved.");
      await onSave();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Profile could not be saved."); }
  }
  return (
    <div className="card" style={{ maxWidth: 860 }}>
      <div className="cpprofile" style={{ marginBottom: 22 }}>
        <div className="cpavatar" aria-hidden>{(user.name || "Member").split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()}</div>
        <div className="cpwho">
          <h3 style={{ marginBottom: 4 }}>{user.name}</h3>
          <p className="muted" style={{ margin: 0 }}>{user.email}</p>
          <div className="row cpbadges">
            <span className="badge goldb">{user.clubTier}</span>
            <span className="badge">Account active</span>
            <span className="badge navyb">Member since {fmtDate(user.createdAt)}</span>
            <span className="badge navyb">Balance {fmtUsd(user.balanceCents)}</span>
            <span className={user.totpEnabled ? "badge" : "badge goldb"}>{user.totpEnabled ? "Authenticator on" : "Authenticator off"}</span>
          </div>
        </div>
        <div className="cpheadside">
          <button className="referchip" onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/register?ref=${user.referralCode}`); setMsg("Invitation link copied."); }}><span>Invitation</span><b>{user.referralCode}</b><span aria-hidden>⧉</span></button>
        </div>
      </div>
      <h3>Profile and identity verification</h3>
      <p className="muted">Verification status: <b>{user.kycStatus}</b>. Club tier: <b>{user.clubTier}</b>.</p>
      <div className="formgrid">
        <div className="field"><label>Full name</label><input value={form.name} onChange={(e) => set("name", e.target.value)} /></div>
        <div className="field"><label>Country</label><input value={form.country} onChange={(e) => set("country", e.target.value)} /></div>
        <div className="field"><label>Phone</label><input value={form.phone} onChange={(e) => set("phone", e.target.value)} /></div>
        <div className="field"><label>Identity document number</label><input value={form.idNumber} onChange={(e) => set("idNumber", e.target.value)} /></div>
      </div>
      <div className="formgrid">
        <div className="field"><label>Public ranking name</label>
          <select value={form.rankingDisplay} onChange={(e) => set("rankingDisplay", e.target.value)}>
            <option value="name">Show my name</option><option value="initials">Show initials only</option>
          </select></div>
        <div className="field"><label>Public ranking visibility</label>
          <select value={form.rankingOptOut ? "out" : "in"} onChange={(e) => set("rankingOptOut", e.target.value === "out")}>
            <option value="in">Include me in Top Investors</option><option value="out">Keep me out of Top Investors</option>
          </select></div>
      </div>
      <div className="field"><label>Withdrawal wallet address</label><input value={form.walletAddress} onChange={(e) => set("walletAddress", e.target.value)} />
        <span className="small muted">Check the address carefully. Withdrawals are paid to this address after team review.</span></div>
      <h3 style={{ marginTop: 26 }}>Change password</h3>
      <p className="muted">Use at least 10 characters with letters and numbers. Other sessions are signed out when your password changes.</p>
      <div className="formgrid">
        <div className="field"><label>Current password</label>
          <input type="password" value={pass.currentPassword} onChange={(e) => setPass({ ...pass, currentPassword: e.target.value })} autoComplete="current-password" /></div>
        <div className="field"><label>New password</label>
          <input type="password" value={pass.newPassword} onChange={(e) => setPass({ ...pass, newPassword: e.target.value })} autoComplete="new-password" /></div>
      </div>
      <button className="btn light" onClick={async () => {
        try { await api("changePassword", pass); setPass({ currentPassword: "", newPassword: "" }); setMsg("Password changed. Other sessions were signed out."); }
        catch (e) { setMsg(e instanceof Error ? e.message : "Password could not be changed."); }
      }}>Change password</button>
      <h3 style={{ marginTop: 26 }}>Recent sign in history</h3>
      {(data?.loginHistory || []).length ? data.loginHistory.slice(0, 8).map((l: Any) => (
        <p className="small muted" key={l.id}>{fmtDate(l.at)} {l.success ? "Successful sign in" : "Failed sign in attempt"}</p>
      )) : <p className="muted">Sign in activity will appear here.</p>}
      <div className="row" style={{ marginTop: 20 }}>
        <button className="btn" onClick={() => save(false)}>Save profile</button>
        <button className="btn light" onClick={() => save(true)}>Save and submit verification</button>
        <Link href="/market" className="btn light">My market watchlist</Link>
      </div>
    </div>
  );
}

function TeamNode({ node, level }: Any) {
  return (
    <div style={{ marginLeft: (level - 1) * 22, padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
      <div className="spread">
        <span><b>{node.name}</b> <span className="muted small">{node.email}</span></span>
        <span className="badge navyb">Level {level}</span>
      </div>
      <p className="small muted" style={{ margin: "4px 0 0" }}>
        Code {node.referralCode}. Joined {fmtDate(node.joinedAt)}. Total invested {fmtUsd(node.totalInvestedCents)}.
      </p>
      {(node.children || []).map((child: Any) => <TeamNode key={child.id} node={child} level={level + 1} />)}
    </div>
  );
}

function SupportPanel({ data, run }: Any) {
  const [form, setForm] = useState({ subject: "", message: "" });
  const [replies, setReplies] = useState<Record<string, string>>({});
  return (
    <div className="grid grid2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3>Contact support</h3>
        <p className="muted">Write to the support team from inside your account. Replies appear here and in your notifications.</p>
        <div className="field"><label>Subject</label><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
        <div className="field"><label>Message</label><textarea rows={6} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
        <button className="btn" onClick={() => run(async () => { await api("supportCreate", form); setForm({ subject: "", message: "" }); }, "Your message was sent to support.")}>Send message</button>
      </div>
      <div className="card">
        <h3>Your conversations</h3>
        {(data.tickets || []).length ? data.tickets.map((t: Any) => (
          <div key={t.id} style={{ borderTop: "1px solid var(--line)", padding: "14px 0" }}>
            <div className="spread"><b>{t.subject}</b><span className="badge navyb">{t.status}</span></div>
            {t.messages.map((m: Any, i: number) => (
              <p className="small muted" key={i}><b>{m.from !== "client" ? "Support team" : "You"}.</b> {m.body}</p>
            ))}
            {t.status !== "closed" ? (
              <div className="row" style={{ marginTop: 10 }}>
                <input style={{ flex: 1 }} placeholder="Write a reply" value={replies[t.id] || ""}
                  onChange={(e) => setReplies({ ...replies, [t.id]: e.target.value })} />
                <button className="btn small light" onClick={() => run(async () => {
                  await api("supportReplyClient", { ticketId: t.id, message: replies[t.id] || "" });
                  setReplies({ ...replies, [t.id]: "" });
                }, "Reply sent.")}>Reply</button>
              </div>
            ) : null}
          </div>
        )) : <p className="muted">No support conversations yet.</p>}
      </div>
    </div>
  );
}

function SecurityPanel({ user, trustedDeviceCount = 0, onSave, setMsg }: Any) {
  const [secret, setSecret] = useState("");
  const [otpauth, setOtpauth] = useState("");
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!otpauth) { setQr(""); return; }
    QRCode.toDataURL(otpauth, { width: 240, margin: 2 }).then(setQr).catch(() => setQr(""));
  }, [otpauth]);
  async function start() {
    setBusy(true);
    try {
      const result = await api("setupTotp");
      setSecret(result.secret || "");
      setOtpauth(result.otpauth || "");
      setMsg("Scan the QR code with your authenticator app, then enter the 6 digit code to confirm.");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Authenticator setup could not start."); }
    setBusy(false);
  }
  async function confirm() {
    setBusy(true);
    try {
      await api("confirmTotp", { code });
      setSecret(""); setOtpauth(""); setCode("");
      setMsg("Authenticator enabled. New devices and withdrawals need a code.");
      await onSave();
    } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be verified."); }
    setBusy(false);
  }
  async function disable() {
    setBusy(true);
    try {
      await api("disableTotp", { code });
      setCode("");
      setMsg("Authenticator protection disabled. Withdrawals stay locked until you enable it again.");
      await onSave();
    } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be verified."); }
    setBusy(false);
  }
  return (
    <div className="card" style={{ maxWidth: 760 }}>
      <h3>Account security</h3>
      <p className="muted">Code asked on a new device only. This device stays trusted for 30 days. Withdrawal always needs a code.</p>
      <p><span className="badge navyb">Trusted devices {trustedDeviceCount}</span></p>
      {trustedDeviceCount ? <button className="btn light small" onClick={async () => { await api("revokeTrustedDevices"); setMsg("Trusted devices revoked. Code will be asked at next sign in."); await onSave(); }}>Revoke trusted devices</button> : null}
      <p>
        <span className={user.totpEnabled ? "badge" : "badge redb"}>
          {user.totpEnabled ? "Authenticator protection enabled" : "Authenticator protection not enabled"}
        </span>
      </p>
      {!user.totpEnabled && !secret ? (
        <button className="btn gold" disabled={busy} onClick={start}>
          {busy ? "Preparing setup" : "Set up authenticator app"}
        </button>
      ) : null}
      {secret ? (
        <div style={{ marginTop: 18 }}>
          <p className="muted">Scan this QR code with your authenticator app. If scanning is not possible, add the secret key manually.</p>
          {qr ? <img src={qr} alt="Authenticator setup QR code" width={240} height={240} style={{ borderRadius: 14, border: "1px solid var(--line)" }} /> : null}
          <div className="notice info" style={{ marginTop: 14 }}>
            Secret key for manual setup
            <div style={{ fontWeight: 800, wordBreak: "break-all", marginTop: 8 }}>{secret}</div>
          </div>
          <div className="field" style={{ marginTop: 14 }}><label>Authenticator code</label>
            <input inputMode="numeric" autoComplete="one-time-code" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 digit code" /></div>
          <button className="btn gold" disabled={busy} onClick={confirm}>
            {busy ? "Verifying code" : "Confirm and enable protection"}
          </button>
        </div>
      ) : null}
      {user.totpEnabled ? (
        <div style={{ marginTop: 18 }}>
          <p className="muted">To remove authenticator protection, enter a current code from your app. Withdrawals stay locked while protection is off.</p>
          <div className="field"><label>Authenticator code</label>
            <input inputMode="numeric" autoComplete="one-time-code" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="6 digit code" /></div>
          <button className="btn danger" disabled={busy} onClick={disable}>
            {busy ? "Verifying code" : "Disable with code"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function CompactShare({ p, balanceCents, onBuy }: Any) {
  const enabled = [1, 2, 3, 4, 5, 6].filter((t: number) => !p.enabledTerms?.length || p.enabledTerms.includes(t));
  const [amount, setAmount] = useState(String(Math.max(1000, p.minCents / 100)));
  const [termMonths, setTermMonths] = useState(enabled[0] || 1);
  const amountCents = Math.round(Number(amount || 0) * 100);
  const pct = p.returnsByTerm[String(termMonths)] ?? 0;
  const funded = p.allocationCents > 0 ? Math.min(100, (p.raisedCents / p.allocationCents) * 100) : 0;
  return (
    <article className="compactshare">
      {p.image ? <img src={p.image} alt={p.name} /> : null}
      <div className="compactbody">
        <div className="row" style={{ gap: 6 }}>
          <span className="badge navyb">{p.sector}</span><span className="badge">{p.city ? `${p.city}, ${p.country}` : p.country}</span>{p.topListed ? <span className="badge goldb">Top listed</span> : null}
        </div>
        <h3>{p.name}</h3>
        <p className="small muted" style={{ margin: 0 }}>{p.company}. From {fmtUsd(p.minCents)}. {funded.toFixed(0)}% funded.</p>
        <div className="compactbuyrow">
          <label>Amount<input type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label>Term<select value={termMonths} onChange={(e) => setTermMonths(Number(e.target.value))}>
            {enabled.map((t: number) => <option key={t} value={t}>{t} {t === 1 ? "month" : "months"}</option>)}
          </select></label>
        </div>
        <div className="spread small">
          <span>Target <b>{pct}%</b></span>
          <span className={balanceCents >= amountCents ? "up" : "down"}>{balanceCents >= amountCents ? "Balance covers this" : `Short ${fmtUsd(amountCents - balanceCents)}`}</span>
        </div>
        <button className="btn gold compactbuy" disabled={amountCents < p.minCents} onClick={() => onBuy(amountCents, termMonths)}>
          Buy share
        </button>
        <Link href={`/projects/${p.id}`} className="small compactlink">View details</Link>
      </div>
    </article>
  );
}

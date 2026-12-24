"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api, AreaChart, Change, fmtUsd, Spark, WatchStar } from "@/components/ui";

type Stock = { id: string; ticker: string; company: string; exchange: string; sector: string; country: string; priceCents: number; changePct: number; points: number[]; status: string };

export default function MarketPage() {
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [query, setQuery] = useState("");
  const [onlyWatch, setOnlyWatch] = useState(false);
  const [selected, setSelected] = useState<Stock | null>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/state?scope=public").then((r) => r.json()).then((d) => {
      setStocks(d.stocks || []); setSelected((d.stocks || [])[0] || null);
    });
    fetch("/api/state?scope=client").then(async (r) => {
      if (!r.ok) return;
      const d = await r.json();
      setSignedIn(true); setWatchlist(d.user?.watchlist || []);
    });
  }, []);
  const filtered = useMemo(() => stocks.filter((s) =>
    (!query || `${s.ticker} ${s.company} ${s.sector}`.toLowerCase().includes(query.toLowerCase())) &&
    (!onlyWatch || watchlist.includes(s.ticker))), [stocks, query, onlyWatch, watchlist]);
  const gainers = [...stocks].sort((a, b) => b.changePct - a.changePct).slice(0, 3);
  const losers = [...stocks].sort((a, b) => a.changePct - b.changePct).slice(0, 3);
  async function toggle(ticker: string) {
    if (!signedIn) { setMsg("Sign in to save companies to your personal watchlist."); return; }
    try {
      const data = await api("toggleWatch", { ticker });
      setWatchlist(data.watchlist || []);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Watchlist could not be updated."); }
  }
  return (
    <>
      <section className="panelhead">
        <div className="wrap">
          <div className="eyebrow">Stock Market Terminal</div>
          <h1 style={{ fontSize: "clamp(32px,4.6vw,48px)" }}>Leading companies at a glance</h1>
          <p className="muted" style={{ maxWidth: 720 }}>
            Reference prices are maintained by the admin and can differ from the live exchange price. Company names are shown for market reference only and do not imply affiliation or endorsement.
          </p>
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          {msg ? <div className="notice info">{msg} <Link href="/login" style={{ fontWeight: 800 }}>Sign in</Link></div> : null}
          <div className="grid grid2" style={{ marginBottom: 22 }}>
            <div className="card">
              <h3>Top gainers</h3>
              {gainers.map((s) => <div className="spread" key={s.id} style={{ padding: "8px 0" }}><span><b>{s.ticker}</b> {s.company}</span><Change pct={s.changePct} /></div>)}
            </div>
            <div className="card">
              <h3>Top decliners</h3>
              {losers.map((s) => <div className="spread" key={s.id} style={{ padding: "8px 0" }}><span><b>{s.ticker}</b> {s.company}</span><Change pct={s.changePct} /></div>)}
            </div>
          </div>
          {selected ? (
            <div className="card" style={{ marginBottom: 22 }}>
              <div className="spread">
                <div><h2 style={{ fontSize: 28, marginBottom: 2 }}>{selected.ticker} {selected.company}</h2>
                <p className="muted small">{selected.exchange} {selected.sector} {selected.country}</p></div>
                <div style={{ textAlign: "right" }}>
                  <div className="bigstat">{fmtUsd(selected.priceCents)}</div>
                  <Change pct={selected.changePct} />
                </div>
              </div>
              <AreaChart points={selected.points} height={210} label="Reference price history maintained by the admin." />
            </div>
          ) : null}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="formgrid">
              <div><label>Search companies</label><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ticker or company name" /></div>
              <div><label>View</label>
                <div className="tabs" style={{ marginBottom: 0 }}>
                  <button className={!onlyWatch ? "tab active" : "tab"} onClick={() => setOnlyWatch(false)}>All listings</button>
                  <button className={onlyWatch ? "tab active" : "tab"} onClick={() => setOnlyWatch(true)}>My watchlist</button>
                </div>
              </div>
            </div>
          </div>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Watch</th><th>Company</th><th>Exchange</th><th>Sector</th><th>Reference price</th><th>Change</th><th>Trend</th><th></th></tr></thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td><WatchStar on={watchlist.includes(s.ticker)} onClick={() => toggle(s.ticker)} /></td>
                    <td><b>{s.ticker}</b><br /><span className="muted small">{s.company}</span></td>
                    <td>{s.exchange}</td><td>{s.sector}</td>
                    <td><b>{fmtUsd(s.priceCents)}</b></td>
                    <td><Change pct={s.changePct} /></td>
                    <td><Spark points={s.points} /></td>
                    <td><button className="btn small light" onClick={() => setSelected(s)}>Chart</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length ? <div className="card" style={{ marginTop: 18 }}><h3>No company matches your view</h3><p className="muted">Clear the search or add companies to your watchlist with the star control.</p></div> : null}
          <p className="small muted" style={{ marginTop: 16 }}>
            Ready to allocate capital? <Link href="/projects" style={{ fontWeight: 800, color: "var(--emerald2)" }}>Explore open share projects</Link> and choose a term from 1 month to 6 months.
          </p>
        </div>
      </section>
    </>
  );
}

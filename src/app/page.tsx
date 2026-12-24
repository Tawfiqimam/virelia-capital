import Link from "next/link";
import { ArrowRight, BarChart3, BellRing, Landmark, RefreshCcw, ShieldCheck, Trophy, Users, Wallet } from "lucide-react";
import { loadState } from "@/lib/store";
import { publicView } from "@/lib/server";
import { AreaChart, Change, CountUp, ProjectCard, Reveal, Spark, Tilt } from "@/components/ui";
import { fmtUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const pub = publicView(await loadState());
  const s = pub.settings;
  const featured = pub.projects.filter((p) => p.featured && p.status === "open").slice(0, 3);
  const shown = featured.length ? featured : pub.projects.filter((p) => p.status === "open").slice(0, 3);
  const gainers = [...pub.stocks].sort((a, b) => b.changePct - a.changePct).slice(0, 4);
  const indexPoints = pub.stocks.length
    ? pub.stocks[0].points.map((_, i) => pub.stocks.reduce((sum, st) => sum + (st.points[Math.min(i, st.points.length - 1)] || 0), 0))
    : [];
  const sectors = new Set(pub.projects.map((p) => p.sector)).size;
  return (
    <>
      <section className="hero">
        <img className="heroimg" src={s.heroImage} alt="Stock exchange trading floor" />
        <div className="heroshade" />
        <div className="herogrid" aria-hidden />
        <div className="orb orb1" aria-hidden />
        <div className="orb orb2" aria-hidden />
        <div className="orb orb3" aria-hidden />
        <div className="wrap heroin">
          <div className="reveal">
            <div className="eyebrow">Global Investment Platform</div>
            <h1>{s.heroTitle}</h1>
            <p className="lead">{s.heroSub}</p>
            <div className="herobtns">
              <Link href="/projects" className="btn gold">Explore Share Projects <ArrowRight size={17} /></Link>
              <Link href="/register" className="btn ghost">Open Client Account</Link>
            </div>
            <div className="herochips">
              <span><Users size={15} /> <CountUp value={pub.stats.registeredClients} /> registered investors</span>
              <span><BarChart3 size={15} /> <CountUp value={pub.stats.activeProjects} /> open projects</span>
              <span><Wallet size={15} /> USDT QR checkout</span>
            </div>
            <p className="small" style={{ color: "#bfd2e8", marginTop: 18 }}>
              Terms from 1 month to 6 months. Investment starts from $1,000. Secure USDT payment through OxaPay on BEP20 or TRC20. Full tracking inside your client panel.
            </p>
          </div>
          <div className="herostage reveal">
            <Tilt max={6}>
              <div className="glass heroglass">
                <div className="spread">
                  <h3>Market Watchlist</h3>
                  <span className="badge goldb">Reference prices</span>
                </div>
                <AreaChart points={indexPoints} height={170} label="Combined watchlist movement based on admin maintained reference prices." />
                <div className="statgrid">
                  <div className="statbox"><b><CountUp value={pub.stats.registeredClients} /></b><span>Registered investors</span></div>
                  <div className="statbox"><b><CountUp value={pub.stats.activeProjects} /></b><span>Open share projects</span></div>
                  <div className="statbox"><b><CountUp value={pub.stats.totalInvestedCents} money /></b><span>Total invested on platform</span></div>
                  <div className="statbox"><b><CountUp value={pub.stats.settledInvestments} /></b><span>Settled investments</span></div>
                </div>
              </div>
            </Tilt>
            <div className="floatcard floatcard1" aria-hidden>
              <span className="floatlabel">Investor count</span>
              <b><CountUp value={pub.stats.registeredClients} /></b>
              <span className="floatsub">Live from platform records</span>
            </div>
            <div className="floatcard floatcard2" aria-hidden>
              <span className="floatlabel">Terms</span>
              <b>1 to 6 months</b>
              <span className="floatsub">From $1,000 per project</span>
            </div>
            <div className="floatcard floatcard3" aria-hidden>
              <span className="floatlabel">Payment</span>
              <b>USDT BEP20 TRC20</b>
              <span className="floatsub">QR checkout inside the site</span>
            </div>
          </div>
        </div>
      </section>

      <section className="counterband">
        <div className="wrap countergrid">
          <Reveal><div className="counter"><b><CountUp value={pub.stats.activeProjects} /></b><span>Open share projects</span><p>Across {sectors} sectors with clear terms</p></div></Reveal>
          <Reveal delay={90}><div className="counter"><b><CountUp value={pub.stats.registeredClients} /></b><span>Registered investors</span><p>{pub.stats.registeredClients > 0 ? "Growing through referral teams" : "Be among the first investors"}</p></div></Reveal>
          <Reveal delay={180}><div className="counter"><b><CountUp value={pub.stocks.length} /></b><span>Market listings</span><p>Leading companies in the terminal</p></div></Reveal>
          <Reveal delay={270}><div className="counter"><b><CountUp value={pub.stats.totalInvestedCents} money /></b><span>Total invested</span><p>Recorded live on the platform</p></div></Reveal>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="spread">
            <div>
              <div className="kicker">Share Projects</div>
              <h2>Featured projects open for investment</h2>
              <p className="muted" style={{ maxWidth: 680 }}>
                Every project page shows the company, sector, country, funding progress, backer count and the target return for each term before you commit capital.
              </p>
            </div>
            <Link href="/projects" className="btn light">View all projects <ArrowRight size={16} /></Link>
          </div>
          {shown.length ? (
            <div className="grid grid3" style={{ marginTop: 28 }}>
              {shown.map((p, i) => <Reveal key={p.id} delay={i * 110}><ProjectCard p={p} /></Reveal>)}
            </div>
          ) : (
            <div className="card" style={{ marginTop: 28 }}>
              <h3>New projects are being prepared</h3>
              <p className="muted">Open a client account and you will see each new share project here as soon as the admin publishes it.</p>
              <Link href="/register" className="btn">Open Account</Link>
            </div>
          )}
        </div>
      </section>

      <section className="section dark">
        <div className="wrap">
          <div className="kicker" style={{ color: "var(--gold2)" }}>Stock Market</div>
          <h2>Follow leading companies from one terminal</h2>
          <p className="muted" style={{ maxWidth: 700 }}>
            Track major listed companies, save your own watchlist inside the client panel and compare movement across the market before you allocate capital.
          </p>
          <div className="grid grid4" style={{ marginTop: 28 }}>
            {gainers.map((st) => (
              <div className="glass marketcard" key={st.id}>
                <div className="spread"><b>{st.ticker}</b><Change pct={st.changePct} /></div>
                <p className="small" style={{ color: "#bfd2e8", margin: "6px 0" }}>{st.company}</p>
                <div className="bigstat" style={{ color: "#fff", fontSize: 25 }}>{fmtUsd(st.priceCents)}</div>
                <Spark points={st.points} width={180} height={42} />
                <p className="small" style={{ color: "#bfd2e8" }}>{st.exchange} {st.sector}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}><Link href="/market" className="btn gold">Open Market Terminal <ArrowRight size={16} /></Link></p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="kicker">How It Works</div>
          <h2>From account to settlement in four clear steps</h2>
          <p className="muted" style={{ maxWidth: 820 }}>{s.aboutText}</p>
          <div className="grid grid4" style={{ marginTop: 28 }}>
            {(s.howSteps || []).map((step, idx) => {
              const icons = [Users, BarChart3, Wallet, Landmark];
              const Icon = icons[idx % icons.length];
              return (
                <Reveal key={step.title} delay={idx * 100}><div className="card hover stepcard">
                  <Icon size={30} color="var(--emerald2)" />
                  <h3 style={{ marginTop: 14 }}>{step.title}</h3>
                  <p className="muted">{step.text}</p>
                </div></Reveal>
              );
            })}
          </div>
          <div className="grid grid3" style={{ marginTop: 20 }}>
            <div className="card"><RefreshCcw size={26} color="var(--emerald2)" /><h3 style={{ marginTop: 12 }}>Smart Auto Invest</h3><p className="muted">Set your amount, term, sector and risk preference. When your balance and a matching open project are ready, the system invests and notifies you. Pause it at any time.</p></div>
            <div className="card"><BellRing size={26} color="var(--emerald2)" /><h3 style={{ marginTop: 12 }}>Project updates and answers</h3><p className="muted">Follow progress posts from the admin and ask questions directly on each project page. Answers appear in public for every investor.</p></div>
            <div className="card"><ShieldCheck size={26} color="var(--emerald2)" /><h3 style={{ marginTop: 12 }}>Transparent records</h3><p className="muted">Every deposit, investment, settlement and withdrawal is written to your ledger with a running balance you can audit at any time.</p></div>
          </div>
        </div>
      </section>

      {s.rankingEnabled ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="spread">
              <div>
                <div className="kicker">Top Investors</div>
                <h2>Investor ranking from real platform activity</h2>
                <p className="muted" style={{ maxWidth: 720 }}>
                  Ranking is calculated from active and settled investment on this platform. Clients choose whether their name or initials appear and any client can leave the public ranking from profile settings.
                </p>
              </div>
              <Link href="/register" className="btn">Join the ranking</Link>
            </div>
            {pub.topInvestors.length ? (
              <>
                <div className="grid grid3" style={{ marginTop: 24, alignItems: "end" }}>
                  {pub.topInvestors.slice(0, 3).map((r) => (
                    <div className="card" key={r.rank} style={{
                      textAlign: "center",
                      paddingTop: r.rank === 1 ? 36 : 24,
                      borderTop: `5px solid ${r.rank === 1 ? "#c9a227" : r.rank === 2 ? "#9aa7b4" : "#b07a45"}`,
                      background: r.rank === 1 ? "linear-gradient(180deg,#fff8e6,#ffffff)" : "#ffffff",
                    }}>
                      <Trophy size={r.rank === 1 ? 38 : 30} color={r.rank === 1 ? "#b98a1d" : "#7c8a99"} />
                      <div className="kicker" style={{ marginTop: 10 }}>Rank {r.rank}</div>
                      <h3>{r.displayName}</h3>
                      <p className="small muted">{r.country || "Global"}</p>
                      <span className="badge goldb">{r.tier}</span>
                      <div className="bigstat" style={{ marginTop: 12 }}>{fmtUsd(r.totalCents)}</div>
                      <p className="small muted">Total invested</p>
                    </div>
                  ))}
                </div>
                {pub.topInvestors.length > 3 ? (
                  <div className="tablewrap" style={{ marginTop: 20 }}><table>
                    <thead><tr><th>Rank</th><th>Investor</th><th>Country</th><th>Club tier</th><th>Total invested</th></tr></thead>
                    <tbody>{pub.topInvestors.slice(3).map((r) => (
                      <tr key={r.rank}><td><b>{r.rank}</b></td><td><b>{r.displayName}</b></td>
                        <td>{r.country || "Global"}</td><td><span className="badge goldb">{r.tier}</span></td><td>{fmtUsd(r.totalCents)}</td></tr>
                    ))}</tbody>
                  </table></div>
                ) : null}
              </>
            ) : (
              <div className="grid grid4" style={{ marginTop: 24 }}>
                {s.clubTiers.map((t) => (
                  <div className="card" key={t.name}>
                    <Trophy size={26} color="#b98a1d" />
                    <h3 style={{ marginTop: 12 }}>{t.name}</h3>
                    <p className="muted">Total invested from {fmtUsd(t.minInvestedCents)}. Your first paid investment places you in the ranking automatically.</p>
                  </div>
                ))}
              </div>
            )}
            {pub.spotlights.length ? (
              <>
                <h3 style={{ marginTop: 34 }}>Investor spotlight</h3>
                <div className="grid grid4" style={{ marginTop: 16 }}>
                  {pub.spotlights.map((x) => (
                    <div className="card" key={x.id}>
                      {x.photo ? <img src={x.photo} alt={x.name} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 999 }} /> : null}
                      <h4 style={{ marginTop: 12 }}>{x.name}</h4>
                      <p className="small muted">{x.country}{x.tier ? ` ${x.tier}` : ""}</p>
                      <p className="muted">{x.line}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {pub.partners.length ? (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="kicker">Partner Companies</div>
            <h2>Companies working with {s.siteName}</h2>
            <div className="grid grid4" style={{ marginTop: 24 }}>
              {pub.partners.map((x) => (
                <div className="card" key={x.id}>
                  {x.logo ? <img src={x.logo} alt={x.name} style={{ height: 52, maxWidth: "100%", objectFit: "contain" }} /> : null}
                  <h4 style={{ marginTop: 12 }}>{x.name}</h4>
                  <p className="small muted">{x.sector}{x.country ? ` ${x.country}` : ""}</p>
                  {x.website ? <a href={x.website} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>Visit website</a> : null}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="spread">
            <div>
              <div className="kicker">Market Watchlist Companies</div>
              <h2>Leading companies tracked in the market terminal</h2>
              <p className="muted" style={{ maxWidth: 720 }}>
                Reference prices are maintained by the admin. Company names are shown for market reference only and do not imply affiliation or endorsement.
              </p>
            </div>
            <Link href="/market" className="btn light">Open Market Terminal</Link>
          </div>
          <div className="grid grid4" style={{ marginTop: 24 }}>
            {pub.stocks.map((st) => (
              <div className="card hover" key={st.id}>
                <div className="spread"><b style={{ fontSize: 20 }}>{st.ticker}</b><Change pct={st.changePct} /></div>
                <p className="small muted" style={{ margin: "6px 0" }}>{st.company}</p>
                <div className="bigstat" style={{ fontSize: 24 }}>{fmtUsd(st.priceCents)}</div>
                <Spark points={st.points} width={170} height={40} />
                <p className="small muted">{st.exchange} {st.sector}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap grid grid2">
          <div className="card" style={{ padding: 0, overflow: "hidden" }}>
            <img src="/images/tower.jpg" alt="Financial district tower at night" style={{ width: "100%", height: 300, objectFit: "cover", display: "block" }} />
            <div style={{ padding: 24 }}>
              <h3>Investor Club</h3>
              <p className="muted">Your club tier rises with your total invested amount across the platform.</p>
              <div className="row">
                {s.clubTiers.map((t) => <span className="badge goldb" key={t.name}>{t.name} from {fmtUsd(t.minInvestedCents)}</span>)}
              </div>
            </div>
          </div>
          <div className="card">
            <div className="kicker">Investment Plans</div>
            <h2 style={{ fontSize: 30 }}>One project. Six terms. Your choice.</h2>
            <div className="terms">
              {[1, 2, 3, 4, 5, 6].map((t) => <div className="term" key={t}><b>{t}</b>{t === 1 ? "month term" : "months term"}</div>)}
            </div>
            <p className="muted">
              Terms run from 1 month to 6 months. Short terms keep capital flexible and longer terms carry higher target returns on most projects.
              Use the calculator to see the target value and the expected monthly breakdown before you invest.
            </p>
            <div className="row">
              <Link href="/calculator" className="btn">Open Calculator</Link>
              <Link href="/transparency" className="btn light">View Transparency</Link>
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              Target returns are objectives for each term. They are not guaranteed. Please read the <Link href="/risk" style={{ fontWeight: 700, color: "var(--emerald2)" }}>risk disclosure</Link> before investing.
            </p>
          </div>
        </div>
      </section>

      <section className="section dark">
        <div className="wrap spread">
          <div>
            <h2>Ready to build your portfolio</h2>
            <p className="muted">Open your client account today and choose your first share project and term.</p>
          </div>
          <Link href="/register" className="btn gold">Open Client Account <ArrowRight size={17} /></Link>
        </div>
      </section>
    </>
  );
}

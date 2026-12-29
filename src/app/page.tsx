import Link from "next/link";
import { ArrowRight, BarChart3, BellRing, Landmark, RefreshCcw, ShieldCheck, Trophy, Users, Wallet } from "lucide-react";
import { currentUser, publicView } from "@/lib/server";
import { Change, CompanySlide, CountUp, LogoMark, ProjectCard, Reveal, Spark } from "@/components/ui";
import { fmtUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { state, user } = await currentUser();
  const pub = publicView(state);
  const s = pub.settings;
  const featured = pub.projects.filter((p) => (p.topListed || p.featured) && p.status === "open").slice(0, 4);
  const shown = featured.length ? featured : pub.projects.filter((p) => p.status === "open").slice(0, 4);
  const gainers = [...pub.stocks].sort((a, b) => b.changePct - a.changePct).slice(0, 4);
  const topCompanies = [...pub.stocks].sort((a, b) => (a.rankOrder || 100) - (b.rankOrder || 100)).slice(0, 8);
  const sectors = new Set(pub.projects.map((p) => p.sector)).size;
  return (
    <>
      <section className="hero">
        <div className="wrap heroin">
          <div className="reveal">
            <div className="brandrow"><LogoMark size={46} /><span>{s.logoText}</span></div>
            <div className="eyebrow">Global Investment Platform</div>
            <h1>{s.heroTitle}</h1>
            <p className="lead">{s.heroSub}</p>
            <div className="herobtns">
              <Link href="/projects" className="btn">Explore Share Projects <ArrowRight size={17} /></Link>
              {user ? <Link href="/app?tab=Invest" className="btn ghost">Buy Shares</Link> : <Link href="/register" className="btn ghost">Open Client Account</Link>}
            </div>
            <div className="herochips">
              <span><ShieldCheck size={15} /> Secure client panel</span>
              <span><Wallet size={15} /> Secure QR checkout</span>
              <span><BarChart3 size={15} /> Terms 1 to 6 months</span>
            </div>
            <div className="truststats">
              <div><b><CountUp value={pub.stats.registeredClients} /></b><span>Registered investors</span></div>
              <div><b><CountUp value={pub.stats.activeProjects} /></b><span>Open projects</span></div>
              <div><b><CountUp value={pub.stats.totalInvestedCents} money /></b><span>Total invested</span></div>
            </div>
<p className="small muted" style={{ marginTop: 16 }}>From $1,000. Profit unlocks after {s.profitUnlockDays} days. Target return is not guaranteed.</p>
          </div>
          <div className="herocollage reveal" aria-hidden>
            <div className="collagemain">
              <img src={shown[0]?.image || s.heroImage} alt="" />
            </div>
            {shown[1] ? (
              <div className="collagecard collagea">
                <img src={shown[1].image} alt="" />
                <b>{shown[1].name}</b>
                <span>{shown[1].city ? `${shown[1].city}, ` : ""}{shown[1].country}</span>
              </div>
            ) : null}
            {shown[2] ? (
              <div className="collagecard collageb">
                <img src={shown[2].image} alt="" />
                <b>{shown[2].name}</b>
                <span>{shown[2].city ? `${shown[2].city}, ` : ""}{shown[2].country}</span>
              </div>
            ) : null}
            <div className="floatcard herofloat">
              <span className="floatlabel">Investor count</span>
              <b><CountUp value={pub.stats.registeredClients} /></b>
              <span className="floatsub">{pub.stats.registeredClients > 0 ? "Live from platform records" : "Be among the first investors"}</span>
            </div>
          </div>
        </div>
      </section>

      <CompanySlide stocks={pub.stocks} />
      <section className="section" style={{ paddingBottom: 10 }}>
        <div className="wrap">
          <div className="spread">
            <div><div className="kicker">Top Ranking</div><h2>Top listed financial companies</h2>
            <p className="muted">Market reference only. Reference prices, checked listing data.</p></div>
            <Link href="/market" className="btn light">Market terminal <ArrowRight size={16} /></Link>
          </div>
          <div className="grid grid4 companygrid" style={{ marginTop: 24 }}>
            {topCompanies.map((st, i) => (
              <Reveal key={st.id} delay={i * 70}><div className="glass companycard">
                <div className="spread"><span className="companymono big">{st.ticker.slice(0, 2)}</span><span className="badge goldb">Rank {i + 1}</span></div>
                <h3>{st.company}</h3>
                <p className="small muted">{st.ticker} · {st.exchange} · {st.sector}</p>
                <p className="small muted">{st.location || st.country}</p>
                <div className="spread"><b>{st.priceCents > 0 ? fmtUsd(st.priceCents) : "Price updating"}</b><Change pct={st.changePct} /></div>
                {st.listingChecked ? <span className="badge">Listing data checked</span> : null}
              </div></Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="counterband">
        <div className="wrap countergrid">
          <Reveal><div className="counter"><b><CountUp value={pub.stats.activeProjects} /></b><span>Open share projects</span><p>Across {sectors} sectors with clear terms</p></div></Reveal>
          <Reveal delay={90}><div className="counter"><b><CountUp value={pub.stats.registeredClients} /></b><span>Registered investors</span><p>{pub.stats.registeredClients > 0 ? "Growing through invitation teams" : "Be among the first investors"}</p></div></Reveal>
          <Reveal delay={180}><div className="counter"><b><CountUp value={pub.stocks.length} /></b><span>Market listings</span><p>Leading companies in the terminal</p></div></Reveal>
          <Reveal delay={270}><div className="counter"><b><CountUp value={pub.stats.totalInvestedCents} money /></b><span>Total invested</span><p>Recorded live on the platform</p></div></Reveal>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="spread">
            <div>
              <div className="kicker">Top Listed</div>
              <h2>Top listed shares</h2>
<p className="muted">Location, profit target and funding progress. Clear and short.</p>
            </div>
            <Link href="/projects" className="btn light">View all projects <ArrowRight size={16} /></Link>
          </div>
          {shown.length ? (
            <div className="grid grid4 toplistedgrid" style={{ marginTop: 28 }}>
              {shown.map((p, i) => <Reveal key={p.id} delay={i * 110}><ProjectCard p={p} /></Reveal>)}
            </div>
          ) : (
            <div className="card" style={{ marginTop: 28 }}>
              <h3>New projects are being prepared</h3>
              <p className="muted">Open a client account and you will see each new share project here as soon as our team publishes it.</p>
              {user ? <Link href="/app" className="btn">Open My Panel</Link> : <Link href="/register" className="btn">Open Account</Link>}
            </div>
          )}
        </div>
      </section>

      <section className="section dark">
        <div className="wrap">
          <div className="kicker">Stock Market</div>
          <h2>Market terminal</h2>
<p className="muted">Leading companies. Live style watchlist.</p>
          <div className="grid grid4" style={{ marginTop: 28 }}>
            {gainers.map((st) => (
              <div className="glass marketcard" key={st.id}>
                <div className="spread"><b>{st.ticker}</b><Change pct={st.changePct} /></div>
                <p className="small muted" style={{ margin: "6px 0" }}>{st.company}</p>
                <div className="bigstat" style={{ fontSize: 25 }}>{fmtUsd(st.priceCents)}</div>
                <Spark points={st.points} width={180} height={42} />
                <p className="small muted">{st.exchange} {st.sector}</p>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 24 }}><Link href="/market" className="btn">Open Market Terminal <ArrowRight size={16} /></Link></p>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="kicker">How It Works</div>
          <h2>Four clear steps</h2>
          
          <div className="grid grid4" style={{ marginTop: 28 }}>
            {(s.howSteps || []).map((step, idx) => {
              const icons = [Users, BarChart3, Wallet, Landmark];
              const Icon = icons[idx % icons.length];
              return (
                <Reveal key={step.title} delay={idx * 100}><div className="card hover stepcard">
                  <span className="stepnum">{idx + 1}</span>
                  <Icon size={26} color="var(--emerald2)" style={{ marginLeft: 10, verticalAlign: "middle" }} />
                  <h3 style={{ marginTop: 8 }}>{step.title}</h3>
                  <p className="muted">{step.text}</p>
                </div></Reveal>
              );
            })}
          </div>
          <div className="grid grid3" style={{ marginTop: 20 }}>
            <div className="card"><RefreshCcw size={26} color="var(--emerald2)" /><h3 style={{ marginTop: 12 }}>Smart Auto Invest</h3><p className="muted">Set your amount, term, sector and risk preference. When your balance and a matching open project are ready, the system invests and notifies you. Pause it at any time.</p></div>
            <div className="card"><BellRing size={26} color="var(--emerald2)" /><h3 style={{ marginTop: 12 }}>Project updates and answers</h3><p className="muted">Follow progress posts from our team and ask questions directly on each project page. Answers appear in public for every investor.</p></div>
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
              {user ? <Link href="/app?tab=Invest" className="btn">Buy Shares</Link> : <Link href="/register" className="btn">Join the ranking</Link>}
            </div>
            {pub.topInvestors.length ? (
              <>
                <div className="grid grid3" style={{ marginTop: 24, alignItems: "end" }}>
                  {pub.topInvestors.slice(0, 3).map((r) => (
                    <div className="card" key={r.rank} style={{
                      textAlign: "center",
                      paddingTop: r.rank === 1 ? 36 : 24,
                      borderTop: `5px solid ${r.rank === 1 ? "#c9a227" : r.rank === 2 ? "#9aa7b4" : "#b07a45"}`,
                      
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
                    <thead><tr><th>Rank</th><th>Investor</th><th>Country</th><th>Membership</th><th>Total invested</th></tr></thead>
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
                Reference prices are maintained by our team. Company names are shown for market reference only and do not imply affiliation or endorsement.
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
              <h3>Membership benefits</h3>
              <p className="muted">Your membership rises with your total invested amount across the platform.</p>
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

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="ctaband spread">
            <div>
              <h2>Ready to build your portfolio</h2>
              <p className="muted">Open your client account today and choose your first share project and term.</p>
            </div>
            {user ? <Link href="/app?tab=Invest" className="btn">Buy Shares <ArrowRight size={17} /></Link> : <Link href="/register" className="btn">Open Client Account <ArrowRight size={17} /></Link>}
          </div>
        </div>
      </section>
    </>
  );
}

import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { loadState } from "@/lib/store";
import { currentUser, publicView } from "@/lib/server";
import { ADMIN_PATH } from "@/lib/adminPath";
import { Change, LogoMark } from "@/components/ui";
import { fmtUsd } from "@/lib/format";
import { configuredSiteUrl } from "@/lib/site";
import InstallApp from "@/components/InstallApp";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#061224" };

export async function generateMetadata(): Promise<Metadata> {
  const pub = publicView(await loadState());
  const base = configuredSiteUrl();
  return {
    title: pub.settings.siteName,
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Virelia" },
    icons: {
      icon: [{ url: "/images/icon-192.png", sizes: "192x192", type: "image/png" }, { url: "/images/icon-512.png", sizes: "512x512", type: "image/png" }],
      apple: [{ url: "/images/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    description: pub.settings.tagline,
    ...(base ? {
      metadataBase: new URL(base),
      alternates: { canonical: "/" },
      openGraph: {
        title: pub.settings.siteName,
        description: pub.settings.tagline,
        url: base,
        siteName: pub.settings.siteName,
        images: [{ url: "/images/og-virelia.png", width: 1200, height: 630 }],
        type: "website" as const,
      },
    } : {}),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { state, user } = await currentUser();
  const pub = publicView(state);
  const initials = user ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "";
  const panelHref = user && user.role === "admin" ? ADMIN_PATH : "/app";
  const s = pub.settings;
  const ticker = [...pub.stocks, ...pub.stocks];
  return (
    <html lang="en">
      <body>
        {pub.announcements.map((a) => (
          <div className="topbar" key={a.id}>{a.title}{a.body ? `. ${a.body}` : ""}</div>
        ))}
        {s.maintenance ? <div className="topbar">Scheduled maintenance is in progress. Investing and deposits will return shortly.</div> : null}
        <header className="header">
          <div className="wrap headerin">
            <Link href="/" className="logo"><LogoMark />{s.logoText}</Link>
            <nav className="nav">
              <Link href="/projects">Share Projects</Link>
              <Link href="/market">Stock Market</Link>
              <Link href="/calculator">Calculator</Link>
              <Link href="/transparency">Transparency</Link>
              <Link href="/faq">FAQ</Link>
            </nav>
            <div className="headbtns">
              {user ? (
                <>
                  <Link href="/app?tab=Invest" className="btn small headinvest">Invest</Link>
                  <Link href={panelHref} className="headuser" aria-label="Open your panel">
                    <span className="headavatar" aria-hidden>{initials}</span>
                    <span className="headusername">{user.name.split(" ")[0]}</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn ghost small">Sign In</Link>
                  <Link href="/register" className="btn small">Open Account</Link>
                </>
              )}
            </div>
          </div>
        </header>
        {pub.stocks.length ? (
          <div className="ticker" aria-label="Market watchlist">
            <div className="tickertrack">
              {ticker.map((st, i) => (
                <span className="tickitem" key={st.id + i}>
                  <b>{st.ticker}</b>{st.priceCents > 0 ? <><span>{fmtUsd(st.priceCents)}</span><Change pct={st.changePct} /></> : <span>{st.company}</span>}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <main>{children}</main>
        <InstallApp />
        <footer className="footer">
          <div className="wrap">
            <div className="footgrid">
              <div>
                <Link href="/" className="logo" style={{ color: "#fff" }}><LogoMark />{s.logoText}</Link>
                <p>{s.footerText || s.tagline}</p>
                <p className="small">Support {s.supportEmail}</p>
                <div className="row">
                  {Object.entries(s.socialLinks || {}).filter(([, url]) => url).map(([name, url]) => (
                    <a key={name} href={url} target="_blank" rel="noreferrer" style={{ textTransform: "capitalize", fontWeight: 700 }}>{name}</a>
                  ))}
                </div>
              </div>
              <div>
                <h3 style={{ color: "#fff" }}>Invest</h3>
                <p><Link href="/projects">Share Projects</Link></p>
                <p><Link href="/market">Stock Market</Link></p>
                <p><Link href="/calculator">Investment Calculator</Link></p>
                <p><Link href="/transparency">Transparency</Link></p>
              </div>
              <div>
                <h3 style={{ color: "#fff" }}>Account</h3>
                {user ? (
                  <>
                    <p><Link href={panelHref}>My Panel</Link></p>
                    <p><Link href="/app?tab=Invest">Buy Shares</Link></p>
                    <p><Link href="/app?tab=Portfolio">My Purchased Shares</Link></p>
                  </>
                ) : (
                  <>
                    <p><Link href="/register">Open Account</Link></p>
                    <p><Link href="/login">Client Sign In</Link></p>
                    <p><Link href="/app">Client Panel</Link></p>
                  </>
                )}
                
              </div>
              <div>
                <h3 style={{ color: "#fff" }}>Company</h3>
                <p><Link href="/faq">Frequently Asked Questions</Link></p>
                <p><Link href="/risk">Risk Disclosure</Link></p>
                <p><Link href="/terms">Terms of Service</Link></p>
                <p><Link href="/privacy">Privacy Policy</Link></p>
              </div>
            </div>
            <hr style={{ borderColor: "rgba(255,255,255,.14)", margin: "30px 0 18px" }} />
            <p className="small">
              Investing involves risk. Target returns shown on project pages are objectives set for each term and are not guaranteed.
              Capital can fall in value and settlement depends on project performance and team review at maturity.
              Company names in the stock market watchlist are shown for market reference only and do not imply affiliation, partnership or endorsement.
              Watchlist prices are reference prices maintained by our team and can differ from the live exchange price.
            </p>
            <p className="small">Copyright {new Date().getFullYear()} {s.siteName}. All rights reserved.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}

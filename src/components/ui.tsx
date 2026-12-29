"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import QRCode from "qrcode";
import { ArrowRight, Star } from "lucide-react";

export { fmtDate, fmtUsd } from "@/lib/format";
import { fmtDate, fmtUsd } from "@/lib/format";
export async function api(action: string, payload: Record<string, unknown> = {}) {
  const res = await fetch("/api/action", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span className="logomark" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="21.5" stroke="#d4af37" strokeWidth="1.6" />
        <path d="M35.5 15.5 A13.5 13.5 0 1 0 35.5 32.5" stroke="#12c98c" strokeWidth="4.4" strokeLinecap="round" />
        <path d="M15 13 L23.5 35 L32 13" stroke="#e7c877" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="38.5" cy="24" r="2" fill="#d4af37" />
      </svg>
    </span>
  );
}
export function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`scrollreveal ${seen ? "seen" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}>{children}</div>
  );
}
export function CountUp({ value, money = false, suffix = "" }: { value: number; money?: boolean; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const start = () => {
      const t0 = performance.now();
      const dur = 1400;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - k, 3);
        setShown(Math.round(value * eased));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    if (typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { start(); io.disconnect(); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value]);
  return <span ref={ref}>{money ? fmtUsd(shown) : shown.toLocaleString("en-US")}{suffix}</span>;
}
export function Tilt({ children, className = "", max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  function move(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `perspective(1100px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateY(-3px)`;
    el.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
  }
  function leave() {
    const el = ref.current;
    if (el) el.style.transform = "";
  }
  return (
    <div ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave}>{children}</div>
  );
}
export function Change({ pct }: { pct: number }) {
  const up = pct >= 0;
  return <span className={up ? "up" : "down"}>{up ? "up" : "down"} {Math.abs(pct).toFixed(2)}%</span>;
}
export function Spark({ points, width = 120, height = 36 }: { points: number[]; width?: number; height?: number }) {
  if (!points.length) return null;
  const min = Math.min(...points), max = Math.max(...points), range = max - min || 1;
  const coords = points.map((p, i) => `${(i / Math.max(1, points.length - 1)) * width},${height - 3 - ((p - min) / range) * (height - 6)}`).join(" ");
  const rising = points[points.length - 1] >= points[0];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <polyline points={coords} fill="none" stroke={rising ? "#0a9d6e" : "#c0392b"} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" className="chartline" />
    </svg>
  );
}
export function AreaChart({ points, height = 190, label }: { points: number[]; height?: number; label?: string }) {
  const width = 640;
  if (!points.length) return <p className="muted">No chart data yet.</p>;
  const min = Math.min(...points) * 0.98, max = Math.max(...points) * 1.02, range = max - min || 1;
  const xy = points.map((p, i) => [(i / Math.max(1, points.length - 1)) * (width - 24) + 12,
    height - 22 - ((p - min) / range) * (height - 44)] as const);
  const line = xy.map((c) => c.join(",")).join(" ");
  const area = `${line} ${width - 12},${height - 14} 12,${height - 14}`;
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} role="img" aria-label={label || "Chart"}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="12" x2={width - 12} y1={height * f} y2={height * f} stroke="rgba(120,150,190,.25)" strokeDasharray="4 5" />
        ))}
        <polygon points={area} fill="rgba(10,157,110,.18)" />
        <polyline points={line} fill="none" stroke="#0a9d6e" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" className="chartline" />
        {xy.map((c, i) => <circle key={i} cx={c[0]} cy={c[1]} r="3.4" fill="#c9a24b" />)}
      </svg>
      {label ? <figcaption className="small muted">{label}</figcaption> : null}
    </figure>
  );
}
export function BarChart({ items }: { items: { label: string; value: number }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="muted">No data yet.</p>;
  return (
    <div>
      {items.map((i) => (
        <div key={i.label} style={{ marginBottom: 12 }}>
          <div className="spread small"><span>{i.label}</span><b>{fmtUsd(i.value)}</b></div>
          <div className="progress"><i style={{ width: `${Math.max(3, (i.value / max) * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

export type PublicProject = {
  id: string; name: string; company: string; ticker: string; sector: string; country: string; city?: string; topListed?: boolean;
  image: string; description: string; minCents: number; maxCents: number; allocationCents: number;
  returnsByTerm: Record<string, number>; enabledTerms?: number[]; riskLevel: string; featured: boolean; status: string;
  raisedCents: number; backers: number;
};
export function ProjectCard({ p, compare, onCompare }: {
  p: PublicProject; compare?: boolean; onCompare?: (p: PublicProject) => void;
}) {
  const pct = p.allocationCents > 0 ? Math.min(100, (p.raisedCents / p.allocationCents) * 100) : 0;
  const terms = [1, 2, 3, 4, 5, 6].filter((t) => !p.enabledTerms?.length || p.enabledTerms.includes(t));
  const returns = terms.map((t) => p.returnsByTerm[String(t)] ?? 0);
  const lowReturn = returns.length ? Math.min(...returns) : 0;
  const highReturn = returns.length ? Math.max(...returns) : 0;
  return (
    <Tilt className="tiltwrap" max={4}>
    <article className="card projectcard">
      {p.image ? (
        <div className="projectimgwrap">
          <img className="projectimg" src={p.image} alt={p.name} loading="lazy" />
          <span className="imgshine" aria-hidden />
          <span className="imgbadge">{p.ticker}</span>
        </div>
      ) : null}
      <div className="projectbody">
        <div className="row">
          <span className="badge">{p.sector}</span>
          <span className="badge navyb">{p.city ? `${p.city}, ${p.country}` : p.country}</span>{p.topListed ? <span className="badge goldb">Top listed</span> : null}
          <span className={p.riskLevel === "High" ? "badge redb" : p.riskLevel === "Low" ? "badge" : "badge goldb"}>{p.riskLevel} risk</span>
          {p.status !== "open" ? <span className="badge redb">{p.status}</span> : null}
        </div>
        <h3 style={{ marginTop: 14, fontSize: 21 }}>{p.name}</h3>
        <p className="muted small" style={{ marginTop: 0 }}>{p.company}</p>
        <p className="muted small">{p.description.slice(0, 86)}{p.description.length > 86 ? "..." : ""}</p>
        <div style={{ marginTop: "auto" }}>
          <div className="raisednum">{fmtUsd(p.raisedCents)}</div>
          <div className="small muted">raised of {fmtUsd(p.allocationCents)} allocation</div>
          <div className="progress"><i style={{ width: `${pct}%`, "--w": `${pct}%` } as CSSProperties} /></div>
          <div className="spread small muted"><span><b style={{ color: "var(--emerald2)" }}>{pct.toFixed(1)}% funded</b></span><span>{p.backers} backers</span></div>
          <div className="campaignmeta">
            <div><b>{fmtUsd(p.minCents)}</b><span>Minimum</span></div>
            <div><b>{terms.length ? `${terms[0]} to ${terms[terms.length - 1]} mo` : "Open"}</b><span>Term</span></div>
            <div><b>{lowReturn}% to {highReturn}%</b><span>Target profit</span></div>
          </div>
          <div className="row" style={{ marginTop: 18 }}>
            <Link className="btn small" href={`/projects/${p.id}`}>View project <ArrowRight size={16} /></Link>
            {onCompare ? (
              <button className="btn small light" onClick={() => onCompare(p)}>{compare ? "Remove compare" : "Compare"}</button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
    </Tilt>
  );
}

export type CheckoutData = {
  paymentId: string; mode: string; network: string; address?: string;
  payAmount?: string; payCurrency?: string; amountCents?: number;
  expiresAt?: string; paymentUrl?: string; status?: string;
};

export function NetworkSelect({ network, setNetwork, enableBep20 = true, enableTrc20 = true }: {
  network: string; setNetwork: (n: string) => void; enableBep20?: boolean; enableTrc20?: boolean;
}) {
  return (
    <div className="field">
      <label>USDT network</label>
      <div className="tabs" style={{ marginBottom: 0 }}>
        {enableBep20 ? <button type="button" className={network === "BEP20" ? "tab active" : "tab"} onClick={() => setNetwork("BEP20")}>USDT BEP20</button> : null}
        {enableTrc20 ? <button type="button" className={network === "TRC20" ? "tab active" : "tab"} onClick={() => setNetwork("TRC20")}>USDT TRC20</button> : null}
      </div>
      <span className="small muted">Choose the network you will send from. The payment address is created for this network only.</span>
    </div>
  );
}

export function CheckoutPanel({ checkout, onPaid }: { checkout: CheckoutData; onPaid?: () => void }) {
  const [qr, setQr] = useState("");
  const [status, setStatus] = useState(checkout.status || "pending");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (checkout.address) {
      const payload = checkout.payAmount ? `${checkout.address}?amount=${checkout.payAmount}` : checkout.address;
      QRCode.toDataURL(payload, { width: 280, margin: 2 }).then(setQr).catch(() => setQr(""));
    }
  }, [checkout.address, checkout.payAmount]);
  useEffect(() => {
    const tick = () => {
      if (checkout.expiresAt) setSecondsLeft(Math.max(0, Math.floor((new Date(checkout.expiresAt).getTime() - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [checkout.expiresAt]);
  useEffect(() => {
    if (status === "paid") return;
    const check = async () => {
      try {
        const data = await api("recheckPayment", { paymentId: checkout.paymentId });
        setStatus(data.status || status);
        if (data.status === "paid") onPaid?.();
      } catch { /* keep waiting */ }
    };
    const id = setInterval(check, 8000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkout.paymentId, status]);
  function copy(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    setCopied(label);
  }
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const statusText = status === "paid" ? "Payment confirmed. Your account is updated."
    : status === "paying" ? "Payment detected. Confirming on the network. Please wait."
    : secondsLeft === 0 && checkout.expiresAt ? "This payment address has expired. Create a new payment to continue."
    : "Waiting for your payment. This page updates automatically.";
  return (
    <div className="card" style={{ borderColor: "var(--gold)", marginTop: 16 }}>
      <div className="spread">
        <h3>Pay with USDT {checkout.network}</h3>
        <span className="badge goldb">{status === "paid" ? "Paid" : status === "paying" ? "Confirming" : "Waiting"}</span>
      </div>
      <div className="notice bad" style={{ fontWeight: 700 }}>
        Send only USDT on the {checkout.network} network and send the exact amount shown below.
        Sending on the wrong network or sending a different amount can lose your funds permanently.
      </div>
      <div style={{ textAlign: "center" }}>
        {qr ? <img src={qr} alt="Payment QR code" width={240} height={240} style={{ borderRadius: 14, border: "1px solid var(--line)" }} /> : null}
        <p style={{ fontSize: 26, fontWeight: 800, margin: "14px 0 2px" }}>{checkout.payAmount} USDT</p>
        <p className="muted" style={{ marginTop: 0 }}>Network <b>USDT {checkout.network}</b></p>
        {checkout.expiresAt ? <p className="muted">Address expires in <b>{mins} minutes {secs} seconds</b></p> : null}
      </div>
      <div className="field">
        <label>Payment address</label>
        <input readOnly value={checkout.address || ""} onFocus={(e) => e.target.select()} />
      </div>
      <div className="row">
        <button className="btn small" onClick={() => copy(checkout.address || "", "Address copied.")}>Copy address</button>
        <button className="btn small light" onClick={() => copy(checkout.payAmount || "", "Amount copied.")}>Copy exact amount</button>
        {copied ? <span className="small muted">{copied}</span> : null}
      </div>
      <div className={status === "paid" ? "notice ok" : "notice info"} style={{ marginTop: 16 }}>{statusText}</div>
      <p className="small muted">Your balance is credited and your investment starts only after OxaPay confirms the payment as paid. A confirming payment never credits early.</p>
    </div>
  );
}

export function InvestBox({ project, gatewayConfigured, balanceCents, onDone, enableBep20 = true, enableTrc20 = true }: {
  project: PublicProject; gatewayConfigured: boolean; balanceCents?: number; onDone?: () => void;
  enableBep20?: boolean; enableTrc20?: boolean;
}) {
  const enabled = [1, 2, 3, 4, 5, 6].filter((t) => !project.enabledTerms?.length || project.enabledTerms.includes(t));
  const [amount, setAmount] = useState(String(Math.max(1000, project.minCents / 100)));
  const [termMonths, setTermMonths] = useState(enabled[0] || 1);
  const [network, setNetwork] = useState(enableBep20 ? "BEP20" : "TRC20");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const amountCents = Math.round(Number(amount || 0) * 100);
  const pct = project.returnsByTerm[String(termMonths)] ?? 0;
  const target = amountCents + Math.round((amountCents * pct) / 100);
  async function pay() {
    setBusy("pay"); setMsg("");
    try {
      const data = await api("createPayment", { kind: "investment", projectId: project.id, amountCents, termMonths, network });
      if (data.mode === "hosted" && data.paymentUrl) { window.location.href = data.paymentUrl; return; }
      setCheckout(data);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Payment could not start."); }
    setBusy("");
  }
  async function fromBalance() {
    setBusy("balance"); setMsg("");
    try {
      await api("investBalance", { projectId: project.id, amountCents, termMonths });
      setMsg("Investment started from your balance. See it in your portfolio.");
      onDone?.();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Investment could not start."); }
    setBusy("");
  }
  return (
    <div className="card">
      <h3>Invest in this project</h3>
      <p className="muted small">{gatewayConfigured
        ? "Step one choose amount. Step two choose term. Step three choose USDT network and pay. Your investment starts as soon as OxaPay confirms payment."
        : "Choose amount and term, then buy from your wallet balance. Deposit in your wallet first if your balance is short."}</p>
      <div className="field">
        <label htmlFor={`amt-${project.id}`}>Amount in USD</label>
        <input id={`amt-${project.id}`} type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <span className="small muted">Minimum {fmtUsd(project.minCents)}. Maximum {fmtUsd(project.maxCents)}.</span>
      </div>
      <div className="field">
        <label>Term</label>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {enabled.map((t) => (
            <button key={t} type="button" className={termMonths === t ? "tab active" : "tab"} onClick={() => setTermMonths(t)}>
              {t} {t === 1 ? "month" : "months"}
            </button>
          ))}
        </div>
      </div>
      {gatewayConfigured ? (
        <NetworkSelect network={network} setNetwork={setNetwork} enableBep20={enableBep20} enableTrc20={enableTrc20} />
      ) : null}
      <p>Target return <b>{pct}%</b>. Target value at maturity <b>{fmtUsd(target)}</b>.</p>
      <p className="small muted">Target profit is not guaranteed. Capital is at risk.</p>
      {msg ? <div className={msg.includes("started") ? "notice ok" : "notice bad"}>{msg}</div> : null}
      {gatewayConfigured ? (
        <button className="btn gold" style={{ width: "100%" }} disabled={busy !== ""} onClick={pay}>
          {busy === "pay" ? "Creating secure payment" : `Pay USDT ${network} and invest`}
        </button>
      ) : null}
      {gatewayConfigured && checkout ? <CheckoutPanel checkout={checkout} onPaid={onDone} /> : null}
      {balanceCents !== undefined ? (
        <button className="btn light" style={{ width: "100%", marginTop: 10 }} disabled={busy !== ""} onClick={fromBalance}>
          {busy === "balance" ? "Starting investment" : `Invest from balance (${fmtUsd(balanceCents)} available)`}
        </button>
      ) : (
        <p className="small muted" style={{ marginTop: 12 }}>New here? <Link href="/register" style={{ fontWeight: 700, color: "var(--emerald2)" }}>Create a client account</Link> first, then pay.</p>
      )}
    </div>
  );
}
export function WatchStar({ on, onClick }: { on: boolean; onClick: () => void }) {
  return <button className={on ? "starbtn on" : "starbtn"} onClick={onClick} aria-label="Toggle watchlist"><Star size={19} fill={on ? "currentColor" : "none"} /></button>;
}

export function CompanySlide({ stocks }: { stocks: AnyStock[] }) {
  const items = stocks.filter((s) => s.visible !== false);
  if (!items.length) return null;
  const row = [...items, ...items];
  return (
    <div className="companyslide" aria-label="Top listed market companies">
      <div className="companyslidetrack">
        {row.map((s, i) => (
          <span className="companychip" key={`${s.id}-${i}`}>
            <span className="companymono">{s.ticker.slice(0, 2)}</span>
            <b>{s.company}</b><small>{s.ticker}</small>
            {s.priceCents > 0 ? <small>{fmtUsd(s.priceCents)}</small> : null}
          </span>
        ))}
      </div>
    </div>
  );
}
type AnyStock = { id: string; ticker: string; company: string; priceCents: number; visible?: boolean };

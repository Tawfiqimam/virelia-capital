"use client";
import { useState, type ReactNode } from "react";
import { Eye, EyeOff, ShieldCheck, TrendingUp, Wallet } from "lucide-react";
import { LogoMark } from "@/components/ui";

export function AuthShell({ title, intro, children, footer }: {
  title: string; intro: string; children: ReactNode; footer: ReactNode;
}) {
  const bars = [34, 42, 38, 52, 48, 63, 58, 74, 69, 86, 80, 96];
  return (
    <section className="authwrap">
      <div className="authvisual">
        <img src="/images/tower.jpg" alt="Financial district tower at night" />
        <div className="authshade" />
        <div className="orb orb1" aria-hidden />
        <div className="orb orb2" aria-hidden />
        <div className="floatcard authfloat1" aria-hidden>
          <span className="floatlabel">Share projects</span>
          <b>Building Hospital Restaurant</b>
          <span className="floatsub">Terms from 1 month to 6 months</span>
        </div>
        <div className="floatcard authfloat2" aria-hidden>
          <span className="floatlabel">Account security</span>
          <b>Email code plus authenticator</b>
          <span className="floatsub">Double check before withdrawal</span>
        </div>
        <div className="authvisualin">
          <div className="brandrow"><LogoMark size={44} /><span>Virelia Capital</span></div>
          <div className="eyebrow">Global Investment Platform</div>
          <h1>Share projects, clear terms, one premium panel.</h1>
          <p>Invest from $1,000 for 1 month to 6 months. Confirm your investment through secure checkout and track every transfer, settlement and commission in real time.</p>
          <div className="authchart" aria-hidden>
            {bars.map((h, i) => <span key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }} />)}
          </div>
          <div className="authpoints">
            <span><ShieldCheck size={17} /> Secure account access</span>
            <span><Wallet size={17} /> Secure QR checkout</span>
            <span><TrendingUp size={17} /> Top Investors ranking</span>
          </div>
        </div>
      </div>
      <div className="authformside">
        <div className="authcard">
          <div className="brandrow dark"><LogoMark size={38} /><span>Virelia Capital</span></div>
          <div className="kicker">Client Account</div>
          <h2 style={{ fontSize: 32 }}>{title}</h2>
          <p className="muted">{intro}</p>
          {children}
          <p className="small muted" style={{ marginTop: 18 }}>{footer}</p>
        </div>
      </div>
    </section>
  );
}

export function PasswordField({ label, value, onChange, autoComplete, onEnter, strength }: {
  label: string; value: string; onChange: (v: string) => void;
  autoComplete: string; onEnter?: () => void; strength?: boolean;
}) {
  const [show, setShow] = useState(false);
  const score = Math.min(4,
    (value.length >= 10 ? 1 : 0) + (value.length >= 12 ? 1 : 0) +
    (/[A-Z]/.test(value) && /[a-z]/.test(value) ? 1 : 0) +
    (/\d/.test(value) || /[^A-Za-z0-9]/.test(value) ? 1 : 0));
  const words = ["Too short", "Basic", "Good", "Strong", "Excellent"];
  return (
    <div className="field">
      <label>{label}</label>
      <div className="passwrap">
        <input type={show ? "text" : "password"} value={value} autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }} />
        <button type="button" className="passbtn" onClick={() => setShow(!show)}
          aria-label={show ? "Hide password" : "Show password"}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {strength ? (
        <>
          <div className="strength" aria-hidden>
            {[0, 1, 2, 3].map((i) => <span key={i} className={i < score ? "on" : ""} />)}
          </div>
          <span className="small muted">
            {value ? `${words[score]}. ` : ""}Use at least 10 characters with letters and numbers. Longer passwords protect your balance better.
          </span>
        </>
      ) : null}
    </div>
  );
}

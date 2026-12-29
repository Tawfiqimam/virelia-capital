"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/components/ui";
import { AuthShell, PasswordField } from "@/components/AuthShell";

function RegisterForm() {
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState(params.get("ref") || "");
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [emailReady, setEmailReady] = useState<boolean | null>(null);
  const [emailVerificationEnabled, setEmailVerificationEnabled] = useState<boolean | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    fetch("/api/state?scope=public").then((r) => r.json()).then((d) => {
      setRegistrationOpen(d.settings?.registrationEnabled !== false);
      setEmailReady(d.settings?.emailConfigured === true);
      setEmailVerificationEnabled(d.settings?.emailVerificationEnabled === true);
    }).catch(() => undefined);
  }, []);
  const cooling = cooldown > 0;
  useEffect(() => {
    if (!cooling) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooling]);
  async function sendCode() {
    if (!name || !email) { setMsg("Please enter your full name and email address."); return; }
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setMsg("Please choose a password with at least 10 characters including letters and numbers.");
      return;
    }
    if (!agree) { setMsg("Please confirm that you have read the terms and risk disclosure."); return; }
    setBusy(true); setMsg("");
    try {
      if (emailVerificationEnabled === false) {
        await api("register", { name, email, password, referralCode });
        setMsg("Account created. Opening your premium client panel now.");
        window.location.href = "/app?tab=Security";
        return;
      }
      await api("registerStart", { name, email, password, referralCode });
      setStep(2); setCooldown(60);
      setMsg(`We sent a 6 digit code to ${email}. Enter it below to open your account. The code expires in 10 minutes.`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be sent."); }
    setBusy(false);
  }
  async function resend() {
    if (cooldown > 0) return;
    setBusy(true); setMsg("");
    try {
      await api("registerResend", { email });
      setCooldown(60);
      setMsg(`A new 6 digit code was sent to ${email}. The earlier code no longer works.`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be sent."); }
    setBusy(false);
  }
  async function verify() {
    if (!/^\d{6}$/.test(code.trim())) { setMsg("Please enter the 6 digit code from your email."); return; }
    setBusy(true); setMsg("");
    try {
      await api("registerVerify", { email, code: code.trim() });
      setMsg("Email verified. Account created. Opening your premium client panel now.");
      window.location.href = "/app?tab=Security";
    } catch (e) { setMsg(e instanceof Error ? e.message : "The code could not be verified."); setBusy(false); }
  }
  const paused = emailVerificationEnabled === true && emailReady === false;
  return (
    <AuthShell title="Open your account"
      intro="Choose share projects, invest from 1 month to 6 months and track every transfer inside your panel."
      footer={<>Already registered? <Link href="/login" style={{ fontWeight: 800, color: "var(--emerald2)" }}>Sign in</Link></>}>
      {!registrationOpen ? <div className="notice info">New account registration is currently switched off. Please contact support.</div> : null}
      {paused ? <div className="notice info">Account opening is paused until email verification is configured. Please contact support.</div> : null}
      {step === 1 ? (
        <>
          {referralCode ? <div className="notice info">Invitation code {referralCode} is applied. Your account will be connected to your invitation team.</div> : null}
          <div className="field"><label>Full name</label>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" /></div>
          <div className="field"><label>Email address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></div>
          <PasswordField label="Create password" value={password} onChange={setPassword} autoComplete="new-password" strength />
          <div className="field"><label>Invitation code if you have one</label>
            <input value={referralCode} onChange={(e) => setReferralCode(e.target.value)} placeholder="Invitation code" /></div>
          <label style={{ display: "flex", gap: 10, fontWeight: 500, alignItems: "flex-start" }}>
            <input type="checkbox" style={{ width: "auto", marginTop: 4 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>I have read the <Link href="/terms" style={{ fontWeight: 800 }}>terms of service</Link> and the <Link href="/risk" style={{ fontWeight: 800 }}>risk disclosure</Link>. I understand target returns are not guaranteed.</span>
          </label>
          {emailVerificationEnabled ? (
            <p className="small muted" style={{ marginTop: 12 }}>
              Step 1 of 2. We email a 6 digit verification code to confirm your email address before your account is created.
            </p>
          ) : null}
          {msg ? <div className="notice bad" style={{ marginTop: 14 }}>{msg}</div> : null}
          <button className="btn gold" style={{ width: "100%", marginTop: 16 }} disabled={busy || !registrationOpen || paused || emailVerificationEnabled === null} onClick={sendCode}>
            {busy ? (emailVerificationEnabled ? "Sending your code" : "Creating your account") : emailVerificationEnabled ? "Email me a verification code" : "Create my account"}
          </button>
        </>
      ) : (
        <>
          <p className="small muted">Step 2 of 2. Enter the code sent to <b>{email}</b>. The code expires in 10 minutes and can be used once.</p>
          <div className="field"><label>Email verification code</label>
            <input inputMode="numeric" autoComplete="one-time-code" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6 digit code" style={{ letterSpacing: 6, fontSize: 20, textAlign: "center" }} /></div>
          {msg ? <div className={busy ? "notice info" : "notice info"} style={{ marginTop: 14 }}>{msg}</div> : null}
          <button className="btn gold" style={{ width: "100%", marginTop: 16 }} disabled={busy} onClick={verify}>
            {busy ? "Verifying your code" : "Verify code and create my account"}
          </button>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn light" disabled={busy || cooldown > 0} onClick={resend}>
              {cooldown > 0 ? `Resend code in ${cooldown} seconds` : "Resend code"}
            </button>
            <button className="btn light" disabled={busy} onClick={() => { setStep(1); setCode(""); setMsg(""); }}>
              Change my details
            </button>
          </div>
          <p className="small muted" style={{ marginTop: 12 }}>
            After your account opens, enable authenticator protection in the Security tab. Withdrawals need your authenticator code and an email code while email verification is switched on.
          </p>
        </>
      )}
    </AuthShell>
  );
}
export default function RegisterPage() {
  useEffect(() => {
    fetch("/api/state?scope=client").then((res) => { if (res.ok) window.location.href = "/app"; }).catch(() => {});
  }, []);
  return <Suspense><RegisterForm /></Suspense>;
}

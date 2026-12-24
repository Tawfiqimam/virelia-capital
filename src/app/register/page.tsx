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
  useEffect(() => { fetch("/api/state?scope=public").then((r) => r.json()).then((d) => setRegistrationOpen(d.settings?.registrationEnabled !== false)).catch(() => undefined); }, []);
  async function submit() {
    if (!name || !email) { setMsg("Please enter your full name and email address."); return; }
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { setMsg("Please choose a password with at least 10 characters including letters and numbers."); return; }
    if (!agree) { setMsg("Please confirm that you have read the terms and risk disclosure."); return; }
    setBusy(true); setMsg("");
    try {
      await api("register", { name, email, password, referralCode });
      setMsg("Account created. Opening your premium client panel now.");
      window.location.href = "/app";
    } catch (e) { setMsg(e instanceof Error ? e.message : "Account could not be created."); setBusy(false); }
  }
  return (
    <AuthShell title="Open your account"
      intro="Choose share projects, invest from 1 month to 6 months and track every payment inside your panel."
      footer={<>Already registered? <Link href="/login" style={{ fontWeight: 800, color: "var(--emerald2)" }}>Sign in</Link></>}>
      {!registrationOpen ? <div className="notice info">New account registration is currently switched off. Please contact support.</div> : null}
      {referralCode ? <div className="notice info">Referral code {referralCode} is applied. Your account will be connected to your referrer team.</div> : null}
      <div className="field"><label>Full name</label>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Your full name" /></div>
      <div className="field"><label>Email address</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></div>
      <PasswordField label="Create password" value={password} onChange={setPassword} autoComplete="new-password" strength />
      <div className="field"><label>Referral code if you have one</label>
        <input value={referralCode} onChange={(e) => setReferralCode(e.target.value)} placeholder="Referral code" /></div>
      <label style={{ display: "flex", gap: 10, fontWeight: 500, alignItems: "flex-start" }}>
        <input type="checkbox" style={{ width: "auto", marginTop: 4 }} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I have read the <Link href="/terms" style={{ fontWeight: 800 }}>terms of service</Link> and the <Link href="/risk" style={{ fontWeight: 800 }}>risk disclosure</Link>. I understand target returns are not guaranteed.</span>
      </label>
      {msg ? <div className={busy ? "notice info" : "notice bad"} style={{ marginTop: 14 }}>{msg}</div> : null}
      <button className="btn gold" style={{ width: "100%", marginTop: 16 }} disabled={busy || !registrationOpen} onClick={submit}>
        {busy ? "Creating your account" : "Create my account"}
      </button>
    </AuthShell>
  );
}
export default function RegisterPage() {
  return <Suspense><RegisterForm /></Suspense>;
}

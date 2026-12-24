"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/components/ui";
import { AuthShell, PasswordField } from "@/components/AuthShell";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [totp, setTotp] = useState("");
  async function submit() {
    if (!email || !password) { setMsg("Please enter your email address and password."); return; }
    setBusy(true); setMsg("");
    try {
      const data = await api("login", { email, password, totp });
      setMsg("Welcome back. Opening your panel now.");
      window.location.href = data.role === "admin" || data.role === "subadmin" ? "/admin" : "/app";
    } catch (e) { setMsg(e instanceof Error ? e.message : "Sign in failed."); setBusy(false); }
  }
  return (
    <AuthShell title="Welcome back"
      intro="Sign in to view your balance, portfolio, ranking position and notifications."
      footer={<>New to the platform? <Link href="/register" style={{ fontWeight: 800, color: "var(--emerald2)" }}>Open a client account</Link></>}>
      <div className="field"><label>Email address</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" /></div>
      <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" onEnter={submit} />
      <div className="field"><label>Authenticator code for admin accounts with two factor protection</label>
        <input inputMode="numeric" value={totp} onChange={(e) => setTotp(e.target.value)} placeholder="6 digit code if enabled" /></div>
      {msg ? <div className={busy ? "notice info" : "notice bad"}>{msg}</div> : null}
      <button className="btn gold" style={{ width: "100%" }} disabled={busy} onClick={submit}>
        {busy ? "Signing in" : "Sign in to my panel"}
      </button>
      <p className="small muted" style={{ marginTop: 14 }}>
        Forgot your password? Contact support from the email address on your account and the admin will help you restore access safely.
      </p>
    </AuthShell>
  );
}

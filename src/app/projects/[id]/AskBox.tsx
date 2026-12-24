"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/components/ui";

export default function AskBox({ projectId }: { projectId: string }) {
  const [question, setQuestion] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true); setMsg("");
    try {
      await api("askQuestion", { projectId, question });
      setQuestion("");
      setMsg("Your question was sent. The answer will appear on this page.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Question could not be sent.");
    }
    setBusy(false);
  }
  return (
    <div className="card">
      <h3>Ask a question</h3>
      <p className="muted small">Questions are answered by the admin in public so every investor can read the answer. You need a client account to ask.</p>
      <div className="field">
        <label htmlFor="question">Your question</label>
        <textarea id="question" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} />
      </div>
      {msg ? <div className={msg.includes("sent") ? "notice ok" : "notice bad"}>{msg}</div> : null}
      <div className="row">
        <button className="btn" disabled={busy || question.trim().length < 5} onClick={submit}>Send question</button>
        <Link href="/login" className="btn light">Sign in</Link>
      </div>
    </div>
  );
}

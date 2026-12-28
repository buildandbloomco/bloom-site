"use client";
import { useState } from "react";

/** "Already a member? Email me my link" */
export default function CircleLinkRequest() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent">("");
  const [err, setErr] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setState("sending");
    const r = await fetch("/api/circle/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    if (!r.ok) { setErr((await r.json().catch(() => ({}))).error || "Something went wrong."); setState(""); return; }
    setState("sent");
  }
  if (state === "sent") return <p role="status" className="small" style={{ margin: 0 }}>If that email is in the circle, your link is on its way. Check your inbox (and spam, just in case).</p>;
  return (
    <form onSubmit={send} className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
      <label className="small" style={{ display: "grid", gap: 6, fontWeight: 600, flex: "1 1 240px" }}>Your email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ minHeight: 44 }} /></label>
      <button className="btn btn-ghost btn-sm" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Email me my link"}</button>
      {err && <p role="alert" className="small" style={{ margin: 0, color: "var(--rust-dark)" }}>{err}</p>}
    </form>
  );
}

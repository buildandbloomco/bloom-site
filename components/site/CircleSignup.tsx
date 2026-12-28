"use client";
import { useState } from "react";

/** Free Reset Circle membership sign-up */
export default function CircleSignup() {
  const [f, setF] = useState({ name: "", email: "", phone: "", company_url: "" });
  const [state, setState] = useState<"" | "sending" | "done">("");
  const [err, setErr] = useState("");
  async function send(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setState("sending");
    const res = await fetch("/api/circle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(d.error || "Something went wrong. Please try again."); setState(""); return; }
    setState("done");
  }
  if (state === "done") return (
    <div role="status" className="stack" style={{ gap: 12 }}>
      <p style={{ margin: 0, fontSize: "1.1rem" }}><strong>Welcome to the circle!</strong> Your members page is ready, and we&rsquo;ve emailed you a link to come back anytime.</p>
      <a className="btn btn-gold" href="/reset-circle/members" style={{ alignSelf: "flex-start" }}>Open my members page</a>
    </div>
  );
  return (
    <form onSubmit={send} className="circle-form">
      <label>Your name<input required type="text" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>Email<input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label>Phone (optional, for text reminders)<input type="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" value={f.company_url} onChange={(e) => setF({ ...f, company_url: e.target.value })} style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
      <button className="btn btn-gold" disabled={state === "sending"}>{state === "sending" ? "Adding you…" : "Join the Reset Circle (free)"}</button>
      {err && <p role="alert" className="small" style={{ margin: 0, color: "#ffd9c7" }}>{err}</p>}
    </form>
  );
}

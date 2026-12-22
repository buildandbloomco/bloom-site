"use client";
import { useState } from "react";

/** "Stay in the circle" sign-up on the Reset Circle page */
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
  if (state === "done") return <p role="status" style={{ margin: 0, fontSize: "1.1rem" }}><strong>You&rsquo;re in the circle.</strong> We&rsquo;ll let you know about the next gathering first.</p>;
  return (
    <form onSubmit={send} className="circle-form">
      <label>Your name<input required type="text" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label>Email<input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label>Phone (optional, for text reminders)<input type="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" value={f.company_url} onChange={(e) => setF({ ...f, company_url: e.target.value })} style={{ position: "absolute", left: -9999, width: 1, height: 1 }} />
      <button className="btn btn-gold" disabled={state === "sending"}>{state === "sending" ? "Adding you…" : "Stay in the circle"}</button>
      {err && <p role="alert" className="small" style={{ margin: 0, color: "#ffd9c7" }}>{err}</p>}
    </form>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EVENT_TYPES } from "@/lib/eventplan-def";

/** Start an event client: their portal, code, and event suite in one step */
export default function NewEventClient() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", contactName: "", email: "", type: "Wedding", date: "", venue: "", guests: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((d) => ({ ...d, [k]: e.target.value }));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/admin/planning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, guests: Number(f.guests) || 0 }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setErr(j.error || "Could not create it."); return; }
    router.push(`/admin/planning/${j.id}`);
  }

  if (!open) return <button className="btn btn-primary" onClick={() => setOpen(true)}>+ New event client</button>;
  return (
    <form onSubmit={create} className="panel" style={{ width: "100%" }}>
      <h3>New event client</h3>
      <div className="grid-3" style={{ gap: 14 }}>
        <label>Name in their portal<input type="text" autoFocus required placeholder="Lyndzi & Noah" value={f.name} onChange={set("name")} /></label>
        <label>Main contact<input type="text" placeholder="Lyndzi Chesteen" value={f.contactName} onChange={set("contactName")} /></label>
        <label>Email<input type="email" value={f.email} onChange={set("email")} /></label>
        <label>Type of event<select value={f.type} onChange={set("type")}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Event date<input type="date" value={f.date} onChange={set("date")} /></label>
        <label>Guests<input type="number" min={0} value={f.guests} onChange={set("guests")} /></label>
      </div>
      <label>Venue<input type="text" placeholder="The Moon on Ponce" value={f.venue} onChange={set("venue")} /></label>
      <div className="row" style={{ gap: 10 }}>
        <button className="btn btn-primary" disabled={busy || !f.name.trim()}>{busy ? "Creating..." : "Create their event suite"}</button>
        <button type="button" className="linkbtn" onClick={() => setOpen(false)}>Cancel</button>
        {err && <span className="error-text">{err}</span>}
      </div>
    </form>
  );
}

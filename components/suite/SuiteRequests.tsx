"use client";

import { useState } from "react";
import { suitePost } from "./post";
import type { EventRequest } from "@/lib/eventplan-def";

type Offer = { id: string; name: string; description: string; price: string };
const STATUS: Record<EventRequest["status"], string> = { new: "Received", quoted: "We replied", added: "Added to your event", declined: "Not this time" };

/** Ask to add a service to the event. Asking never charges anything. */
export default function SuiteRequests({ offers, initial }: { offers: Offer[]; initial: EventRequest[] }) {
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const [reqs, setReqs] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true); setMsg("");
    try {
      const p = await suitePost({ request: { serviceId: pick, note } });
      setReqs(p.requests); setPick(""); setNote(""); setMsg("Thank you. We will reply here with the details and price.");
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="stack" style={{ gap: 26 }}>
      {offers.length > 0 && (
        <div className="st-grid-3">
          {offers.map((o) => (
            <button key={o.id} type="button" className="st-offer" aria-pressed={pick === o.id} onClick={() => setPick(pick === o.id ? "" : o.id)} style={{ textAlign: "left", font: "inherit", color: "inherit" }}>
              <h4>{o.name}</h4>
              <span className="st-muted" style={{ fontSize: "0.98rem" }}>{o.description}</span>
              <span className="price">{o.price}</span>
            </button>
          ))}
        </div>
      )}
      <div className="st-card stack" style={{ gap: 16 }}>
        <label className="st-field">{pick ? "Anything we should know?" : "Or tell us what you have in mind"}<textarea rows={3} value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="A dessert table, extra florals for the ceremony, a lounge for the after party..." /></label>
        <div className="row between" style={{ gap: 12, flexWrap: "wrap" }}>
          <span className="st-muted small">Asking never charges you. We reply with the price and details first.</span>
          <button type="button" className="st-btn solid" disabled={busy || (!pick && !note.trim())} onClick={send}>{busy ? "Sending..." : "Send request"}</button>
        </div>
        {msg && <p className="st-saved" role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>
      {reqs.length > 0 && (
        <div className="st-card">
          <h3 style={{ marginBottom: 6 }}>Your requests</h3>
          {reqs.map((r) => (
            <div key={r.id} className="st-task" style={{ alignItems: "flex-start" }}>
              <div className="what stack" style={{ gap: 4 }}>
                <strong>{r.label}</strong>
                {r.note && <span className="st-muted small">&ldquo;{r.note}&rdquo;</span>}
                {r.reply && <span className="small" style={{ paddingLeft: 12, borderLeft: "2px solid var(--st-gold)" }}>{r.reply}</span>}
              </div>
              <span className={`st-pill ${r.status === "added" ? "done" : r.status === "quoted" ? "wait" : ""}`}>{STATUS[r.status]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

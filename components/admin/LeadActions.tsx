"use client";

import { useMemo, useState } from "react";
import type { Lead } from "@/lib/types";
import { firstName } from "@/lib/format";
import { renderEmail, type EmailBrand } from "@/lib/email-template";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function LeadActions({ lead, guest, brand, from }: { lead: Lead; guest?: { clientId: string; code: string } | null; brand: EmailBrand; from: string }) {
  const first = firstName(lead.name) || "there";
  const [mail, setMail] = useState<null | { subject: string; heading: string; body: string; signoff: string; err: string }>(null);
  const [sending, setSending] = useState(false);
  const [emailed, setEmailed] = useState(lead.emailed ?? []);
  const preview = useMemo(() => (mail ? renderEmail(brand, { heading: mail.heading, body: mail.body || " ", signoff: mail.signoff }).html : ""), [mail, brand]);
  function openMail() {
    setMail({
      subject: "Your inquiry with Build & Bloom Collective",
      heading: `Thank you for reaching out, ${first}`,
      body: `Hi ${first},\n\nThank you for reaching out to Build & Bloom Collective. I read what you shared, and I would love to learn more about what you're working toward.\n\n[Your note here]`,
      signoff: "With care,\nJadon",
      err: "",
    });
  }
  async function sendMail() {
    if (!mail) return;
    if (mail.body.includes("[Your note here]")) return setMail({ ...mail, err: "Replace [Your note here] with your message first." });
    setSending(true);
    const res = await fetch(`/api/admin/leads/${lead.id}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(mail) });
    const j = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) return setMail({ ...mail, err: j.error || "Something went wrong." });
    setMail(null); setEmailed(j.emailed ?? emailed); setStatus(j.status ?? status);
    setMsg(`Emailed ${lead.email}.`);
  }
  const [status, setStatus] = useState(lead.status);
  const [lane, setLane] = useState(lead.lane);
  const [notes, setNotes] = useState(lead.notes);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/admin/leads/${lead.id}`;

  async function patch(body: Partial<Lead>) {
    const res = await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg(res.ok ? "Saved" : "Could not save");
  }

  async function convert() {
    setBusy(true);
    const res = await fetch(`${url}/convert`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      return setMsg(data.error || "Could not create the client.");
    }
    window.location.href = data.consultId ? `/admin/clients/${data.clientId}/consult/${data.consultId}` : `/admin/clients/${data.clientId}`;
  }

  return (
    <>
      <section className="panel">
        <h3>Next step</h3>
        {guest ? (
          <>
            <p className="small" style={{ margin: 0 }}><span className="tag gold">Event guest</span> They have a guest pass for their event ticket. {guest.code ? <>Their access code is <strong>{guest.code}</strong>.</> : null}</p>
            <a className="btn btn-sm btn-ghost" href={`/api/admin/clients/${guest.clientId}/preview`} target="_blank" rel="noopener noreferrer">View their ticket ↗</a>
            <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={async () => {
              if (!confirm("Make them an active client? They'll move to Clients with a full portal (Money, business tools, billing) Their access code stays the same.")) return;
              setBusy(true);
              const r = await fetch(`/api/admin/clients/${guest.clientId}/access`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "full" }) });
              const j = await r.json().catch(() => ({}));
              if (!r.ok) { setBusy(false); return setMsg("That didn't work. Try again."); }
              window.location.href = `/admin/clients/${guest.clientId}`;
            }}>{busy ? "Working..." : "Make active client"}</button>
            <p className="tiny muted">Do this when they start working with you.</p>
          </>
        ) : lead.clientId ? (
          <a className="btn btn-sm btn-dark" href={`/admin/clients/${lead.clientId}`}>Open their client portal</a>
        ) : (
          <>
            <button type="button" className="btn btn-sm btn-primary" onClick={convert} disabled={busy}>
              {busy ? "Creating..." : "Create client portal"}
            </button>
            <p className="tiny muted">Creates their portal and access code, and starts a consultation sheet already filled in with their answers so you are ready for the call.</p>
          </>
        )}
        <button type="button" className="btn btn-sm btn-ghost" onClick={openMail} disabled={!lead.email}>Email {first}</button>
        {emailed.length > 0 && <p className="tiny muted" style={{ margin: 0 }}>Last emailed {day(emailed[emailed.length - 1].at)}: &ldquo;{emailed[emailed.length - 1].subject}&rdquo;{emailed.length > 1 ? ` (${emailed.length} emails)` : ""}</p>}
      </section>
      {mail && (
        <div role="dialog" aria-modal="true" aria-label={`Email ${first}`} onClick={(e) => { if (e.target === e.currentTarget && !sending) setMail(null); }}
          style={{ position: "fixed", inset: 0, background: "rgba(20,24,20,.55)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div className="panel stack" style={{ gap: 12, width: "min(820px, 100%)", maxHeight: "94vh", overflow: "auto", background: "var(--paper, #fffdf8)" }}>
            <div className="row between" style={{ gap: 8 }}><h3 style={{ margin: 0 }}>Email {first}</h3><button type="button" className="linkbtn" disabled={sending} onClick={() => setMail(null)}>Close</button></div>
            <div className="small stack" style={{ gap: 4, borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
              <span><strong>To:</strong> {lead.name ? `${lead.name} <${lead.email}>` : lead.email}</span>
              <span><strong>From:</strong> {from}</span>
              <span className="muted">Replies come to {brand.email || "your business email"}.</span>
            </div>
            <label>Subject<input type="text" maxLength={160} value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value, err: "" })} /></label>
            <label>Heading <span className="hint">The big line at the top. Leave blank for none.</span><input type="text" maxLength={140} value={mail.heading} onChange={(e) => setMail({ ...mail, heading: e.target.value, err: "" })} /></label>
            <label>Message <span className="hint">A blank line starts a new paragraph. **words** makes them bold.</span><textarea rows={8} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value, err: "" })} /></label>
            <label>Sign-off<textarea rows={2} value={mail.signoff} onChange={(e) => setMail({ ...mail, signoff: e.target.value })} /></label>
            <details>
              <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>Preview how it looks</summary>
              <iframe title="Email preview" srcDoc={preview} style={{ width: "100%", height: 460, border: "1px solid var(--line)", borderRadius: 8, background: "#fff", marginTop: 8 }} />
            </details>
            {mail.err && <p className="error-text" style={{ margin: 0 }} role="alert">{mail.err}</p>}
            <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <button type="button" className="btn btn-primary" disabled={sending || !mail.subject.trim() || !mail.body.trim()} onClick={sendMail}>{sending ? "Sending..." : "Send email"}</button>
              <button type="button" className="linkbtn" disabled={sending} onClick={() => setMail(null)}>Cancel</button>
              <a className="tiny muted" style={{ marginLeft: "auto" }} href={`mailto:${lead.email}?subject=${encodeURIComponent(mail.subject)}`}>Use my own email app instead</a>
            </div>
            {lead.status === "new" && <p className="tiny muted" style={{ margin: 0 }}>Sending marks this lead as Contacted.</p>}
          </div>
        </div>
      )}
      <section className="panel">
        <h3>Type</h3>
        <select value={lane} onChange={(e) => { const v = e.target.value as Lead["lane"]; setLane(v); patch({ lane: v }); }}>
          <option value="personal">Individual</option>
          <option value="business">Business</option>
          <option value="orgs">Helping organization</option>
          <option value="other">Other</option>
        </select>
        <h3>Status</h3>
        <select value={status} onChange={(e) => { const v = e.target.value as Lead["status"]; setStatus(v); patch({ status: v }); }}>
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="converted">Became a client</option>
          <option value="closed">Closed / not a fit</option>
        </select>
        <label>
          Notes
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => patch({ notes })} />
        </label>
        {msg && <p className="small muted" role="status">{msg}</p>}
        <button
          type="button"
          className="linkbtn danger small"
          style={{ alignSelf: "flex-start" }}
          onClick={async () => {
            if (!confirm("Delete this lead?")) return;
            await fetch(url, { method: "DELETE" });
            window.location.href = "/admin/leads";
          }}
        >
          Delete lead
        </button>
      </section>
    </>
  );
}

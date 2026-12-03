"use client";

import { useState } from "react";
import type { Appointment } from "@/lib/course-types";
import { CONSULT_TYPES } from "@/lib/consult";

interface Props {
  clientId: string;
  clientEmail: string;
  initial: Appointment[];
  defaultLink: string;
  emailOn: boolean;
  today: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const addMin = (t: string, n: number) => { const x = toMin(t) + n; return `${pad(Math.floor(x / 60) % 24)}:${pad(x % 60)}`; };
const t12 = (t: string) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; };
const dayText = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const sortKey = (a: Appointment) => a.date + (a.start || "00:00");

interface Form { id: string; title: string; date: string; start: string; minutes: number; link: string; notes: string; dayBefore: boolean; morningOf: boolean }

export default function ClientConsults({ clientId, clientEmail, initial, defaultLink, emailOn, today }: Props) {
  const [items, setItems] = useState(initial);
  const blank = (): Form => ({ id: "", title: items.length ? "Discovery call" : "Free consult", date: "", start: "10:00", minutes: 30, link: defaultLink, notes: "", dayBefore: true, morningOf: true });
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ id: string; text: string; bad?: boolean } | null>(null);
  const [extra, setExtra] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [pv, setPv] = useState<{ a: Appointment; subject: string; to: string[]; html: string; from: string; note: string; err: string; mode: "invite" | "tomorrow" | "today" } | null>(null);

  const upcoming = items.filter((a) => a.date >= today).sort((x, y) => sortKey(x).localeCompare(sortKey(y)));
  const past = items.filter((a) => a.date < today).sort((x, y) => sortKey(y).localeCompare(sortKey(x)));

  function edit(a: Appointment) {
    const minutes = a.start && a.end && toMin(a.end) > toMin(a.start) ? toMin(a.end) - toMin(a.start) : 30;
    setForm({ id: a.id, title: a.title, date: a.date, start: a.start || "10:00", minutes, link: a.link, notes: a.notes, dayBefore: !!a.remind?.dayBefore, morningOf: !!a.remind?.morningOf });
    setMsg(null);
  }

  async function save(e: React.SyntheticEvent, thenInvite: boolean) {
    e.preventDefault();
    if (!form) return;
    if (!form.date) return setMsg({ id: "form", text: "Pick a date.", bad: true });
    setBusy("save");
    const body = { title: form.title, date: form.date, start: form.start, end: form.start ? addMin(form.start, form.minutes) : "", kind: "consult", clientId, link: form.link.trim(), notes: form.notes, remind: { dayBefore: form.dayBefore, morningOf: form.morningOf } };
    const res = await fetch(form.id ? `/api/admin/appointments/${form.id}` : "/api/admin/appointments", { method: form.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy("");
    if (!res.ok) return setMsg({ id: "form", text: data.error || "Could not save.", bad: true });
    const moved = !!data.clientStatus;
    if (moved) { window.dispatchEvent(new CustomEvent("bb:client-status", { detail: data.clientStatus })); delete data.clientStatus; }
    setItems((xs) => [...xs.filter((x) => x.id !== data.id), data]);
    setForm(null);
    if (body.link && !/^https?:\/\//.test(body.link)) setMsg({ id: data.id, text: "Saved, but the meeting link needs to start with https://", bad: true });
    else setMsg({ id: data.id, text: form.id ? "Updated." : `Scheduled. It's on your calendar and in their portal.${moved ? " They're now in the consult stage." : ""}` });
    if (thenInvite) await preview(data);
  }

  // Open the email exactly as the client will get it; nothing sends until you press Send
  async function preview(a: Appointment, note = pv?.note ?? "", mode: "invite" | "tomorrow" | "today" = "invite") {
    setBusy(`pv-${a.id}`);
    const res = await fetch(`/api/admin/appointments/${a.id}/invite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ extra, note, preview: true, ...(mode !== "invite" ? { reminder: mode } : {}) }) });
    const data = await res.json().catch(() => ({}));
    setBusy("");
    if (!res.ok) return setMsg({ id: a.id, text: data.error || "Could not load the preview.", bad: true });
    setPv({ a, subject: pv && pv.a.id === a.id && pv.mode === mode && pv.subject ? pv.subject : data.subject, to: data.to, html: data.html, from: data.from, note, err: "", mode });
  }

  async function send() {
    if (!pv) return;
    if (!pv.to.length) return setPv({ ...pv, err: "Add at least one email address." });
    setBusy("send");
    const res = await fetch(`/api/admin/appointments/${pv.a.id}/invite`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ extra, note: pv.note, subject: pv.subject }) });
    const data = await res.json().catch(() => ({}));
    setBusy("");
    if (!res.ok) return setPv({ ...pv, err: data.error || "Could not send." });
    setItems((xs) => xs.map((x) => (x.id === pv.a.id ? data : x)));
    setMsg({ id: pv.a.id, text: `Invite sent to ${data.invitedTo}.` });
    setPv(null);
  }

  async function remove(a: Appointment) {
    if (!confirm(`Remove the ${a.title} on ${dayText(a.date)}? This doesn't email the client.`)) return;
    setBusy(`del-${a.id}`);
    const res = await fetch(`/api/admin/appointments/${a.id}`, { method: "DELETE" });
    setBusy("");
    if (res.ok) setItems((xs) => xs.filter((x) => x.id !== a.id));
  }

  async function copy(a: Appointment) {
    try { await navigator.clipboard.writeText(a.link); setMsg({ id: a.id, text: "Zoom link copied." }); } catch { /* ignore */ }
  }

  const row = (a: Appointment, isPast: boolean) => (
    <div key={a.id} className="stack" style={{ gap: 6, borderTop: "1px solid var(--line)", paddingTop: 12, opacity: isPast ? 0.7 : 1 }}>
      <div className="row between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div className="stack" style={{ gap: 2 }}>
          <strong>{a.title}</strong>
          <span className="small">{dayText(a.date)}{a.start ? ` · ${t12(a.start)}${a.end ? ` to ${t12(a.end)}` : ""} ET` : ""}</span>
          {a.link ? <a className="small" href={a.link} target="_blank" rel="noopener noreferrer" style={{ wordBreak: "break-all" }}>{a.link}</a> : <span className="small muted">No meeting link yet</span>}
          {!isPast && <span className="small muted">Reminders: {a.remind?.dayBefore || a.remind?.morningOf ? [a.remind.dayBefore && "day before", a.remind.morningOf && "morning of"].filter(Boolean).join(" and ") : "off"}
            {emailOn && a.remind?.dayBefore && <> · <button type="button" className="linkbtn small" onClick={() => preview(a, "", "tomorrow")}>preview day-before</button></>}
            {emailOn && a.remind?.morningOf && <> · <button type="button" className="linkbtn small" onClick={() => preview(a, "", "today")}>preview morning-of</button></>}
          </span>}
          {a.invitedAt && <span className="small muted">Invite sent {new Date(a.invitedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} to {a.invitedTo}</span>}
        </div>
        {!isPast && (
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {a.link && <button type="button" className="btn btn-sm" onClick={() => copy(a)}>Copy link</button>}
            {emailOn && <button type="button" className="btn btn-sm btn-dark" disabled={!!busy} onClick={() => preview(a, "")}>{busy === `pv-${a.id}` ? "Opening..." : a.invitedAt ? "Resend invite" : "Email invite"}</button>}
            <button type="button" className="linkbtn small" onClick={() => edit(a)}>Edit</button>
            <button type="button" className="linkbtn small" disabled={!!busy} onClick={() => remove(a)}>Remove</button>
          </div>
        )}
      </div>
      {a.notes && <p className="small muted" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{a.notes}</p>}
      {msg?.id === a.id && <p className={msg.bad ? "error-text" : "small"} style={{ margin: 0 }}>{msg.text}</p>}
    </div>
  );

  return (
    <section className="card stack" style={{ gap: 14 }}>
      <div className="row between" style={{ flexWrap: "wrap", gap: 8 }}>
        <div className="stack" style={{ gap: 2 }}>
          <h3 style={{ margin: 0 }}>Consultations</h3>
          <span className="small muted">Schedule their consult with your Zoom link. It shows on your calendar and in their portal with a Join button.</span>
        </div>
        {!form && <button type="button" className="btn btn-primary btn-sm" onClick={() => { setForm(blank()); setMsg(null); }}>+ Schedule consult</button>}
      </div>

      {form && (
        <form className="stack" style={{ gap: 10, background: "var(--soft, #f7f4ee)", padding: 16, borderRadius: 10 }} onSubmit={(e) => save(e, false)}>
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <label style={{ flex: "1 1 180px" }}>Type
              <select value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}>
                {[...new Set([...CONSULT_TYPES.filter((t) => t !== "Other"), form.title])].map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label style={{ flex: "1 1 150px" }}>Date<input type="date" value={form.date} min={form.id ? undefined : today} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
            <label style={{ flex: "1 1 120px" }}>Start (ET)<input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
            <label style={{ flex: "1 1 120px" }}>Length
              <select value={form.minutes} onChange={(e) => setForm({ ...form, minutes: Number(e.target.value) })}>
                {[15, 20, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? "s" : ""}`}</option>)}
              </select>
            </label>
          </div>
          <label>Zoom link <span className="hint">{defaultLink ? "Your usual room is filled in. Paste a different one for this call if needed." : "Paste the Zoom link for this call. Tip: save your usual room under Settings, Booking, and it fills in here."}</span>
            <input type="url" placeholder="https://zoom.us/j/..." value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />
          </label>
          <div className="stack" style={{ gap: 6 }}>
            <span className="small" style={{ fontWeight: 600 }}>Reminder emails {!emailOn && <span className="hint">(turn on once email is set up in Vercel)</span>}</span>
            <label style={{ flexDirection: "row", alignItems: "center", gap: 8, fontWeight: 400 }} className="small">
              <input type="checkbox" style={{ width: "auto" }} checked={form.dayBefore} onChange={(e) => setForm({ ...form, dayBefore: e.target.checked })} /> The day before, around 8 AM ET
            </label>
            <label style={{ flexDirection: "row", alignItems: "center", gap: 8, fontWeight: 400 }} className="small">
              <input type="checkbox" style={{ width: "auto" }} checked={form.morningOf} onChange={(e) => setForm({ ...form, morningOf: e.target.checked })} /> The morning of, around 8 AM ET (skipped for calls at 8 or earlier)
            </label>
          </div>
          <label>Notes <span className="hint">Just for you; not shown to the client</span><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          {emailOn && (
            <label>Also send the invite to <span className="hint">{clientEmail ? `Goes to ${clientEmail}. Add anyone else, separated by commas.` : "No email on this client yet. Add one in their details below, or type it here."}</span>
              <input type="text" placeholder="name@example.com" value={extra} onChange={(e) => setExtra(e.target.value)} />
            </label>
          )}
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            {emailOn && <button type="button" className="btn btn-primary" disabled={!!busy} onClick={(e) => save(e, true)}>{busy ? "Saving..." : "Save and preview invite"}</button>}
            <button className={emailOn ? "btn" : "btn btn-primary"} disabled={!!busy}>{busy === "save" ? "Saving..." : form.id ? "Save changes" : "Save"}</button>
            <button type="button" className="linkbtn" onClick={() => setForm(null)}>Cancel</button>
          </div>
          {msg?.id === "form" && <p className="error-text" style={{ margin: 0 }}>{msg.text}</p>}
        </form>
      )}

      {upcoming.length === 0 && !form && <p className="small muted" style={{ margin: 0 }}>Nothing scheduled yet.</p>}
      {upcoming.map((a) => row(a, false))}
      {past.length > 0 && (
        <button type="button" className="linkbtn small" style={{ alignSelf: "flex-start" }} onClick={() => setShowPast((v) => !v)}>
          {showPast ? "Hide past" : `Past (${past.length})`}
        </button>
      )}
      {showPast && past.map((a) => row(a, true))}
      {pv && (
        <div role="dialog" aria-modal="true" aria-label="Preview invite" onClick={(e) => { if (e.target === e.currentTarget && busy !== "send") setPv(null); }}
          style={{ position: "fixed", inset: 0, background: "rgba(20,24,20,.55)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
          <div className="card stack" style={{ gap: 12, width: "min(760px, 100%)", maxHeight: "94vh", overflow: "auto", background: "var(--paper, #fffdf8)" }}>
            <div className="row between" style={{ gap: 8 }}>
              <h3 style={{ margin: 0 }}>{pv.mode === "invite" ? "Preview invite" : pv.mode === "tomorrow" ? "Day-before reminder" : "Morning-of reminder"}</h3>
              <button type="button" className="linkbtn" onClick={() => setPv(null)} disabled={busy === "send"}>Close</button>
            </div>
            <div className="small stack" style={{ gap: 4, borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
              <span><strong>To:</strong> {pv.to.length ? pv.to.join(", ") : <span className="error-text">No email yet. Add one below.</span>}</span>
              <span><strong>From:</strong> {pv.from}</span>
              {pv.mode === "invite" ? (
                <label className="small" style={{ fontWeight: 400 }}><strong>Subject</strong> <span className="hint">Edit it if you like</span>
                  <input type="text" maxLength={200} value={pv.subject} onChange={(e) => setPv({ ...pv, subject: e.target.value })} />
                </label>
              ) : <span><strong>Subject:</strong> {pv.subject}</span>}
              {pv.mode === "invite" ? <span><strong>Attached:</strong> calendar invite (they can tap Yes to add it to their calendar)</span>
                : <span><strong>Sends:</strong> automatically {pv.mode === "tomorrow" ? "the day before" : "the morning of"}, around 8 AM ET. Nothing to do.</span>}
            </div>
            <iframe title="Email preview" srcDoc={pv.html} style={{ width: "100%", height: 460, border: "1px solid var(--line)", borderRadius: 8, background: "#fff" }} />
{pv.mode === "invite" && (<>
            <label>Add a personal note <span className="hint">Optional. Shows under the time and Zoom line.</span>
              <textarea rows={3} value={pv.note} onChange={(e) => setPv({ ...pv, note: e.target.value })} placeholder="Looking forward to hearing more about your practice. Come with one thing that feels heavy right now." />
            </label>
            <label>Also send to <span className="hint">Separate addresses with commas</span>
              <input type="text" placeholder="name@example.com" value={extra} onChange={(e) => setExtra(e.target.value)} />
            </label>
</>)}
            {pv.err && <p className="error-text" style={{ margin: 0 }}>{pv.err}</p>}
            {pv.mode !== "invite" ? <button type="button" className="btn" style={{ alignSelf: "flex-start" }} onClick={() => setPv(null)}>Done</button> : <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" disabled={!!busy} onClick={send}>{busy === "send" ? "Sending..." : "Send invite"}</button>
              <button type="button" className="btn" disabled={!!busy} onClick={() => preview(pv.a, pv.note, pv.mode)}>{busy.startsWith("pv-") ? "Updating..." : "Update preview"}</button>
              <button type="button" className="linkbtn" disabled={busy === "send"} onClick={() => setPv(null)}>Cancel</button>
            </div>}
          </div>
        </div>
      )}
    </section>
  );
}

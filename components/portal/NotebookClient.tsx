"use client";
import { useEffect, useRef, useState } from "react";
import RichEditor from "./RichEditor";
import { toText } from "@/lib/rich";

type Entry = { id: string; title: string; body: string; sessionId: string; promptId: string; shared: boolean; sharedAt: string | null; createdAt: string; updatedAt: string; editedBy?: string | null };
type Prompt = { id: string; text: string; sessionId: string; createdAt: string };
type Session = { id: string; title: string; date: string };
type Reply = { id: string; entryId: string; body: string; createdAt: string; readAt: string | null };

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** The client's notebook: prompts from you, their pages, and a share switch on each page */
export default function NotebookClient({ initial, prompts, sessions, owner, api = "/api/portal/notebook", share = true, openFirst = null, replies: initialReplies = [] }: { initial: Entry[]; prompts: Prompt[]; sessions: Session[]; owner: string; api?: string; share?: boolean; openFirst?: string | null; replies?: Reply[] }) {
  const [entries, setEntries] = useState<Entry[]>(initial);
  const [openId, setOpenId] = useState<string | null>(openFirst);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  const [replies, setReplies] = useState<Reply[]>(initialReplies);
  const pending = useRef<Record<string, Partial<Entry>>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const answered = new Set(entries.map((e) => e.promptId).filter(Boolean));
  const waiting = prompts.filter((p) => !answered.has(p.id));
  const open = entries.find((e) => e.id === openId) ?? null;
  const sessionName = (id: string) => { const s = sessions.find((x) => x.id === id); return s ? `${s.title}${s.date ? ` · ${day(s.date)}` : ""}` : ""; };

  async function flush() {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const batch = pending.current; pending.current = {};
    for (const [id, patch] of Object.entries(batch)) {
      const res = await fetch(api, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...patch }) });
      if (!res.ok) { setErr((await res.json().catch(() => ({}))).error || "Couldn't save. Check your connection."); setStatus(""); return; }
    }
    setErr(""); setStatus("Saved");
  }
  useEffect(() => {
    const out = () => {
      for (const [id, patch] of Object.entries(pending.current)) fetch(api, { method: "PUT", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...patch }) });
      pending.current = {};
    };
    window.addEventListener("pagehide", out);
    return () => window.removeEventListener("pagehide", out);
  }, []);

  function edit(id: string, patch: Partial<Entry>, now = false) {
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e)));
    pending.current[id] = { ...pending.current[id], ...patch };
    setStatus("Saving…");
    if (timer.current) clearTimeout(timer.current);
    if (now) flush(); else timer.current = setTimeout(flush, 800);
  }

  async function create(promptId = "") {
    await flush();
    const res = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ promptId }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(data.error || "Couldn't start a page."); return; }
    setEntries((list) => [data.entry, ...list]);
    setOpenId(data.entry.id); setStatus("");
  }

  async function remove(id: string) {
    if (!confirm("Delete this page? This can't be undone.")) return;
    delete pending.current[id];
    await fetch(api, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    setEntries((list) => list.filter((e) => e.id !== id));
    setOpenId(null);
  }

  async function choose(id: string | null) {
    await flush(); setOpenId(id); setStatus("");
    if (id && replies.some((r) => r.entryId === id && !r.readAt)) {
      setReplies((all) => all.map((r) => (r.entryId === id && !r.readAt ? { ...r, readAt: new Date().toISOString() } : r)));
      fetch("/api/portal/notebook/replies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ entryId: id }) });
    }
  }
  const unread = (id: string) => replies.some((r) => r.entryId === id && !r.readAt);
  const notes = open ? replies.filter((r) => r.entryId === open.id) : [];

  const promptFor = open?.promptId ? prompts.find((p) => p.id === open.promptId) : null;
  // Pages started from a question used to take the whole question as their title; show those as untitled so the title is easy to set
  const asked = (e: Entry) => (e.promptId ? prompts.find((p) => p.id === e.promptId)?.text ?? "" : "");
  const titleOf = (e: Entry) => (e.title && e.title === asked(e).slice(0, 140) ? "" : e.title);
  const label = (e: Entry) => titleOf(e).trim() || asked(e) || "Untitled page";

  return (
    <div className={`nb ${open ? "has-open" : ""}`}>
      <aside className="nb-side stack" style={{ gap: 16 }}>
        {waiting.length > 0 && (
          <section className="nb-prompts">
            <span className="eyebrow">From {owner}</span>
            {waiting.map((p) => (
              <div key={p.id} className="nb-prompt">
                <p style={{ margin: 0 }}>{p.text}</p>
                {p.sessionId && sessionName(p.sessionId) && <span className="tiny muted">For {sessionName(p.sessionId)}</span>}
                <button type="button" className="btn btn-sm btn-primary" onClick={() => create(p.id)}>Write about this</button>
              </div>
            ))}
          </section>
        )}
        <button type="button" className="btn btn-dark" onClick={() => create()}>+ New page</button>
        {entries.length === 0 ? (
          <p className="small muted" style={{ margin: 0 }}>No pages yet. Start one whenever something is on your mind.</p>
        ) : (
          <ul className="nb-list" aria-label="Your pages">
            {entries.map((e) => (
              <li key={e.id}>
                <button type="button" className={`nb-item ${e.id === openId ? "on" : ""}`} aria-current={e.id === openId ? "true" : undefined} onClick={() => choose(e.id)}>
                  <span className="nb-item-title">{unread(e.id) && <span className="nb-dot" aria-label={`New note from ${owner}`} />}{label(e)}</span>
                  <span className="nb-item-snip">{toText(e.body).replace(/\s+/g, " ").trim().slice(0, 90) || "Nothing written yet"}</span>
                  <span className="tiny muted">{day(e.updatedAt)}{unread(e.id) ? <span className="nb-badge reply">New note</span> : null}{!share ? null : e.shared ? <span className="nb-badge">Shared</span> : <span className="nb-badge private">Private</span>}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="nb-page" aria-live="polite">
        {!open ? (
          <div className="nb-empty">
            <p className="muted" style={{ margin: 0 }}>Choose a page, start a new one, or answer one of {owner}&rsquo;s questions.</p>
          </div>
        ) : (
          <div className="stack" style={{ gap: 16 }}>
            <div className="row between" style={{ gap: 10, flexWrap: "wrap" }}>
              <button type="button" className="linkbtn small nb-back" onClick={() => choose(null)}>&larr; All pages</button>
              <span className="tiny muted" role="status">{err ? <span style={{ color: "var(--rust-dark)" }}>{err}</span> : status}</span>
            </div>
            {promptFor && <div className="nb-asked"><span className="eyebrow">{owner} asked</span><p style={{ margin: 0 }}>{promptFor.text}</p></div>}
            <label className="sr-only" htmlFor="nb-title">Page title</label>
            <input id="nb-title" className="nb-title" placeholder="Give this page a title" value={titleOf(open)} maxLength={140} onChange={(e) => edit(open.id, { title: e.target.value })} />
            <RichEditor key={open.id} id="nb-body" label="Your writing" value={open.body} onChange={(html) => edit(open.id, { body: html })} />
            {notes.length > 0 && (
              <div className="nb-replies" aria-label={`Notes from ${owner}`}>
                {notes.map((r) => (
                  <div key={r.id} className="nb-reply">
                    <span className="eyebrow">From {owner} · {day(r.createdAt)}</span>
                    <p style={{ margin: 0 }}>{r.body}</p>
                  </div>
                ))}
              </div>
            )}
            {sessions.length > 0 && (
              <label className="small" style={{ fontWeight: 600 }}>
                About a session (optional)
                <select value={open.sessionId} onChange={(e) => edit(open.id, { sessionId: e.target.value }, true)}>
                  <option value="">Not tied to a session</option>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.title}{s.date ? ` · ${day(s.date)}` : ""}</option>)}
                </select>
              </label>
            )}
            {share && <div className={`nb-share ${open.shared ? "on" : ""}`}>
              <label className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                <input type="checkbox" role="switch" aria-checked={open.shared} checked={open.shared} onChange={(e) => edit(open.id, { shared: e.target.checked }, true)} style={{ marginTop: 4 }} />
                <span className="stack" style={{ gap: 2 }}>
                  <strong>Share with {owner}</strong>
                  <span className="small muted">{open.shared ? `${owner} can read this page before your next session. Turn it off anytime to make it private again.` : `Private. Only you can see this page.`}</span>
                </span>
              </label>
            </div>}
            <div className="row between" style={{ gap: 10 }}>
              <span className="tiny muted">Started {day(open.createdAt)}{open.editedBy ? ` · Edited by ${open.editedBy} ${day(open.updatedAt)}` : ""}</span>
              <button type="button" className="linkbtn small" style={{ color: "var(--rust-dark)" }} onClick={() => remove(open.id)}>Delete page</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

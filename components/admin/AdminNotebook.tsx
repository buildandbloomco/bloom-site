"use client";
import { useMemo, useState } from "react";
import NotebookClient from "@/components/portal/NotebookClient";
import RichEditor, { RichView } from "@/components/portal/RichEditor";
import { toHtml, toText } from "@/lib/rich";

type Entry = { id: string; title: string; body: string; sessionId: string; promptId: string; shared: boolean; sharedAt: string | null; createdAt: string; updatedAt: string; editedBy?: string | null };
type Reply = { id: string; entryId: string; body: string; createdAt: string; readAt: string | null };
type Shared = Entry & { clientId: string; clientName: string; sessionTitle: string; promptText: string; seen: boolean; replies: Reply[]; hasEmail: boolean; html: string };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Your notebook: pages clients share with you, and your own private pages */
export default function AdminNotebook({ shared, mine, startTab, startClient }: { shared: Shared[]; mine: Entry[]; startTab: "shared" | "mine"; startClient: string }) {
  const [tab, setTab] = useState<"shared" | "mine">(startTab);
  const [pages, setPages] = useState(shared);
  const [who, setWho] = useState(startClient);
  const [openId, setOpenId] = useState<string | null>(null);
  const [myPages, setMyPages] = useState(mine);
  const [myOpen, setMyOpen] = useState<string | null>(null);
  const [myKey, setMyKey] = useState(0);
  const [draft, setDraft] = useState("");
  const [emailThem, setEmailThem] = useState(true);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState(false);
  const [eTitle, setETitle] = useState("");
  const [eBody, setEBody] = useState("");
  const [eMsg, setEMsg] = useState("");

  const clients = useMemo(() => {
    const m = new Map<string, { id: string; name: string; count: number; unseen: number; latest: string }>();
    for (const p of pages) {
      const c = m.get(p.clientId) ?? { id: p.clientId, name: p.clientName, count: 0, unseen: 0, latest: "" };
      c.count++; if (!p.seen) c.unseen++;
      const t = p.updatedAt > (p.sharedAt ?? "") ? p.updatedAt : (p.sharedAt ?? p.updatedAt); if (t > c.latest) c.latest = t;
      m.set(p.clientId, c);
    }
    // Clients with something new first, then most recent activity
    return [...m.values()].sort((a, b) => (b.unseen > 0 ? 1 : 0) - (a.unseen > 0 ? 1 : 0) || b.latest.localeCompare(a.latest));
  }, [pages]);
  const current = clients.find((c) => c.id === who) ?? null;
  const list = pages.filter((p) => p.clientId === who);
  const open = pages.find((p) => `${p.clientId}:${p.id}` === openId) ?? null;
  const unseen = pages.filter((p) => !p.seen).length;

  function read(p: Shared) {
    setOpenId(`${p.clientId}:${p.id}`); setDraft(""); setMsg(""); setEditing(false); setEMsg("");
    if (!p.seen) {
      setPages((all) => all.map((x) => (x === p ? { ...x, seen: true } : x)));
      fetch("/api/admin/notebook/seen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, entryId: p.id, updatedAt: p.updatedAt }) });
    }
  }
  function startEdit(p: Shared) {
    setETitle(p.title === p.promptText.slice(0, 140) ? "" : p.title); setEBody(p.body); setEMsg(""); setEditing(true);
  }
  async function saveEdit(p: Shared) {
    setEMsg("Saving…");
    const res = await fetch("/api/admin/notebook/shared", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, entryId: p.id, title: eTitle, body: eBody }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { setEMsg(d.error || "Couldn't save. Try again."); return; }
    setPages((all) => all.map((x) => (x.clientId === p.clientId && x.id === p.id ? { ...x, ...d.entry, html: toHtml(d.entry.body), seen: true } : x)));
    setEditing(false); setEMsg("Saved. They'll see a small \"Edited by Jadon\" note on this page.");
  }
  async function sendReply(p: Shared) {
    if (!draft.trim()) return;
    setSending(true); setMsg("");
    const res = await fetch("/api/admin/notebook/reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, entryId: p.id, body: draft, email: emailThem && p.hasEmail }) });
    const d = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) { setMsg(d.error || "Couldn't send. Try again."); return; }
    setPages((all) => all.map((x) => (x.clientId === p.clientId && x.id === p.id ? { ...x, replies: [...x.replies, d.reply] } : x)));
    setDraft("");
    setMsg(d.emailed ? "Sent, and they got an email that you replied." : "Sent. It's under their page in their notebook.");
  }
  async function removeReply(p: Shared, id: string) {
    if (!confirm("Delete this reply? It will disappear from their notebook.")) return;
    await fetch("/api/admin/notebook/reply", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, id }) });
    setPages((all) => all.map((x) => (x.clientId === p.clientId && x.id === p.id ? { ...x, replies: x.replies.filter((r) => r.id !== id) } : x)));
  }
  async function noteOn(p: Shared) {
    const res = await fetch("/api/admin/notebook/mine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: `Notes on ${p.clientName}: ${p.title.trim() || "Untitled page"}`, body: "" }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) { alert(d.error || "Couldn't start a page."); return; }
    setMyPages((m) => [d.entry, ...m]); setMyOpen(d.entry.id); setMyKey((k) => k + 1); setTab("mine");
  }

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="nb-tabs" role="tablist" aria-label="Notebook">
        <button role="tab" aria-selected={tab === "shared"} className={tab === "shared" ? "on" : ""} onClick={() => setTab("shared")}>Shared with me{unseen > 0 && <span className="tag gold" style={{ marginLeft: 8, padding: "2px 8px" }}>{unseen} new</span>}</button>
        <button role="tab" aria-selected={tab === "mine"} className={tab === "mine" ? "on" : ""} onClick={() => setTab("mine")}>My pages</button>
      </div>

      <div hidden={tab !== "shared"} role="tabpanel">
        {!current ? (
          clients.length === 0 ? <p className="small muted" style={{ margin: 0 }}>No shared pages yet. When a client turns on &ldquo;Share with Jadon&rdquo; for a page, their name shows up here.</p> : (
            <ul className="nb-clients" aria-label="Clients who shared pages">
              {clients.map((c) => (
                <li key={c.id}>
                  <button type="button" className="nb-client" onClick={() => { setWho(c.id); setOpenId(null); }}>
                    <span className="nb-client-name">{c.unseen > 0 && <span className="nb-dot" aria-hidden="true" />}{c.name}</span>
                    <span className="small muted">{c.count} shared {c.count === 1 ? "page" : "pages"}{c.unseen > 0 ? <strong className="nb-client-new"> · {c.unseen} new</strong> : null}</span>
                    <span className="tiny muted">Last shared {day(c.latest)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
        <div className="stack" style={{ gap: 14 }}>
        <div className="row between" style={{ gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
          <button type="button" className="linkbtn small" onClick={() => { setWho(""); setOpenId(null); }}>&larr; All clients</button>
          <h2 style={{ margin: 0, flex: 1, fontSize: "1.5rem" }}>{current.name}</h2>
          <a className="small" href={`/admin/clients/${current.id}/desk`}>Their meeting view</a>
        </div>
        <div className={`nb ${open ? "has-open" : ""}`}>
          <aside className="nb-side stack" style={{ gap: 12 }}>
            {list.length === 0 ? <p className="small muted" style={{ margin: 0 }}>No shared pages right now.</p> : (
              <ul className="nb-list" aria-label={`Pages ${current.name} shared`}>
                {list.map((p) => (
                  <li key={`${p.clientId}:${p.id}`}>
                    <button type="button" className={`nb-item ${openId === `${p.clientId}:${p.id}` ? "on" : ""}`} onClick={() => read(p)}>
                      <span className="nb-item-title">{!p.seen && <span className="nb-dot" aria-label="New" />}{p.title.trim() || "Untitled page"}</span>
                      <span className="nb-item-snip">{toText(p.body).replace(/\s+/g, " ").trim().slice(0, 90) || "Nothing written yet"}</span>
                      <span className="tiny muted">Shared {day(p.sharedAt ?? p.updatedAt)}{p.updatedAt > (p.sharedAt ?? "") ? ` · updated ${day(p.updatedAt)}` : ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
          <section className="nb-page">
            {!open ? <div className="nb-empty"><p className="muted" style={{ margin: 0 }}>Choose a shared page to read it.</p></div> : (
              <div className="stack" style={{ gap: 14 }}>
                <div className="row between" style={{ gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="linkbtn small nb-back" onClick={() => setOpenId(null)}>&larr; Back to pages</button>
                  <span className="small"><strong>{open.clientName}</strong>{open.sessionTitle ? <span className="muted"> · about {open.sessionTitle}</span> : null}</span>
                </div>
                {open.promptText && <div className="nb-asked"><span className="eyebrow">You asked</span><p style={{ margin: 0 }}>{open.promptText}</p></div>}
                {editing ? (
                  <div className="stack" style={{ gap: 12 }}>
                    <label className="sr-only" htmlFor="nb-edit-title">Page title</label>
                    <input id="nb-edit-title" className="nb-title" placeholder="Give this page a title" value={eTitle} maxLength={140} onChange={(e) => setETitle(e.target.value)} />
                    <RichEditor key={open.id} id="nb-edit-body" label="Page text" value={eBody} onChange={setEBody} />
                    <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEdit(open)}>Save changes</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setEMsg(""); }}>Cancel</button>
                    </div>
                    <span className="tiny muted">They&rsquo;ll see &ldquo;Edited by Jadon&rdquo; on this page.</span>
                  </div>
                ) : (
                  <>
                    <div className="row between" style={{ gap: 10, alignItems: "flex-end" }}>
                      <h2 className="nb-title" style={{ margin: 0, flex: 1, textTransform: "none", letterSpacing: 0, fontWeight: 400, color: "var(--espresso, #2a1c15)" }}>{(open.title === open.promptText.slice(0, 140) ? "" : open.title).trim() || "Untitled page"}</h2>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => startEdit(open)}>Edit page</button>
                    </div>
                    <RichView html={open.html} />
                  </>
                )}
                {eMsg && !editing && <span className="small" role="status">{eMsg}</span>}
                {open.editedBy && !editing && <span className="tiny muted">You edited this page {day(open.updatedAt)}.</span>}
                {open.replies.length > 0 && (
                  <div className="nb-replies" aria-label="Your replies">
                    {open.replies.map((r) => (
                      <div key={r.id} className="nb-reply">
                        <span className="eyebrow">Your reply · {day(r.createdAt)}{r.readAt ? " · Read" : ""}</span>
                        <p style={{ margin: 0 }}>{r.body}</p>
                        <button type="button" className="linkbtn tiny" style={{ alignSelf: "flex-start", color: "var(--rust-dark)" }} onClick={() => removeReply(open, r.id)}>Delete reply</button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="nb-reply-box stack" style={{ gap: 8 }}>
                  <label className="small" htmlFor="nb-reply" style={{ fontWeight: 600 }}>Reply under their page</label>
                  <textarea id="nb-reply" rows={3} maxLength={4000} placeholder="An encouraging word, a question to sit with, or a resource…" value={draft} onChange={(e) => setDraft(e.target.value)} />
                  <div className="row between" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    {open.hasEmail ? (
                      <label className="small row" style={{ gap: 8, alignItems: "center" }}><input type="checkbox" checked={emailThem} onChange={(e) => setEmailThem(e.target.checked)} /> Email them that I replied</label>
                    ) : <span className="tiny muted">No email on file, so they&rsquo;ll see it next time they open their notebook.</span>}
                    <button type="button" className="btn btn-primary btn-sm" disabled={sending || !draft.trim()} onClick={() => sendReply(open)}>{sending ? "Sending…" : "Send reply"}</button>
                  </div>
                  {msg && <span className="small" role="status">{msg}</span>}
                </div>
                <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => noteOn(open)}>Write my notes on this</button>
                  <a className="btn btn-ghost btn-sm" href={`/admin/clients/${open.clientId}/desk`}>Open their meeting view</a>
                </div>
                <span className="tiny muted">Shared {day(open.sharedAt ?? open.updatedAt)}. You always see their latest version. Your replies show under their page in their notebook; their writing never changes. If they turn sharing off, it leaves your notebook.</span>
              </div>
            )}
          </section>
        </div>
        </div>
        )}
      </div>
      <div hidden={tab !== "mine"} role="tabpanel">
        <div className="stack" style={{ gap: 10 }}>
          <p className="small muted" style={{ margin: 0 }}>Private to you. Clients never see these pages.</p>
          <NotebookClient key={myKey} initial={myPages} prompts={[]} sessions={[]} owner="Jadon" api="/api/admin/notebook/mine" share={false} openFirst={myOpen} />
        </div>
      </div>
    </div>
  );
}

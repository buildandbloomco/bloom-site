"use client";
import { useMemo, useState } from "react";
import NotebookClient from "@/components/portal/NotebookClient";

type Entry = { id: string; title: string; body: string; sessionId: string; promptId: string; shared: boolean; sharedAt: string | null; createdAt: string; updatedAt: string };
type Shared = Entry & { clientId: string; clientName: string; sessionTitle: string; promptText: string; seen: boolean };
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

  const clients = useMemo(() => [...new Map(pages.map((p) => [p.clientId, p.clientName])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [pages]);
  const list = pages.filter((p) => !who || p.clientId === who);
  const open = pages.find((p) => `${p.clientId}:${p.id}` === openId) ?? null;
  const unseen = pages.filter((p) => !p.seen).length;

  function read(p: Shared) {
    setOpenId(`${p.clientId}:${p.id}`);
    if (!p.seen) {
      setPages((all) => all.map((x) => (x === p ? { ...x, seen: true } : x)));
      fetch("/api/admin/notebook/seen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId: p.clientId, entryId: p.id, updatedAt: p.updatedAt }) });
    }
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
        <div className={`nb ${open ? "has-open" : ""}`}>
          <aside className="nb-side stack" style={{ gap: 12 }}>
            {clients.length > 1 && (
              <label className="small" style={{ fontWeight: 600 }}>Client
                <select value={who} onChange={(e) => { setWho(e.target.value); setOpenId(null); }}>
                  <option value="">All clients</option>
                  {clients.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
            )}
            {list.length === 0 ? <p className="small muted" style={{ margin: 0 }}>No shared pages yet. When a client turns on &ldquo;Share with Jadon&rdquo; for a page, it shows up here.</p> : (
              <ul className="nb-list" aria-label="Shared pages">
                {list.map((p) => (
                  <li key={`${p.clientId}:${p.id}`}>
                    <button type="button" className={`nb-item ${openId === `${p.clientId}:${p.id}` ? "on" : ""}`} onClick={() => read(p)}>
                      <span className="nb-badge" style={{ marginLeft: 0 }}>{p.clientName}</span>
                      <span className="nb-item-title">{!p.seen && <span className="nb-dot" aria-label="New" />}{p.title.trim() || "Untitled page"}</span>
                      <span className="nb-item-snip">{p.body.trim().slice(0, 90) || "Nothing written yet"}</span>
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
                  <button type="button" className="linkbtn small nb-back" onClick={() => setOpenId(null)}>&larr; All shared pages</button>
                  <span className="small"><strong>{open.clientName}</strong>{open.sessionTitle ? <span className="muted"> · about {open.sessionTitle}</span> : null}</span>
                </div>
                {open.promptText && <div className="nb-asked"><span className="eyebrow">You asked</span><p style={{ margin: 0 }}>{open.promptText}</p></div>}
                <h2 className="nb-title" style={{ margin: 0, textTransform: "none", letterSpacing: 0, fontWeight: 400, color: "var(--espresso, #2a1c15)" }}>{open.title.trim() || "Untitled page"}</h2>
                <div className="nb-body nb-read">{open.body || "Nothing written yet."}</div>
                <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                  <button type="button" className="btn btn-dark btn-sm" onClick={() => noteOn(open)}>Write my notes on this</button>
                  <a className="btn btn-ghost btn-sm" href={`/admin/clients/${open.clientId}/desk`}>Open their meeting view</a>
                </div>
                <span className="tiny muted">Shared {day(open.sharedAt ?? open.updatedAt)}. You always see their latest version. If they turn sharing off, it leaves your notebook.</span>
              </div>
            )}
          </section>
        </div>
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

"use client";
import { useState } from "react";
import type { SharedNotebook } from "@/lib/notebook";

type Session = { id: string; title: string; date: string };
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Your side of a client's notebook: questions you leave them, and the pages they chose to share */
export default function NotebookAdmin({ clientId, initial, sessions }: { clientId: string; initial: SharedNotebook; sessions: Session[] }) {
  const [nb, setNb] = useState(initial);
  const [text, setText] = useState("");
  const [sid, setSid] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const answered = new Set(nb.answered);
  const sName = (id: string) => sessions.find((s) => s.id === id)?.title || "";

  async function call(method: "POST" | "DELETE", body: object) {
    setBusy(true); setMsg("");
    const res = await fetch(`/api/admin/clients/${clientId}/notebook`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg(data.error || "Something went wrong."); return false; }
    setNb(data); return true;
  }

  return (
    <div className="stack" style={{ gap: 14 }}>
      <span className="small muted">Their pages are private unless they share one. Shared pages show up here.</span>

      <div className="stack" style={{ gap: 8 }}>
        <label className="small">Leave them a question
          <textarea rows={2} maxLength={400} value={text} placeholder="What felt heavy this week?" onChange={(e) => setText(e.target.value)} style={{ minHeight: 64 }} />
        </label>
        {sessions.length > 0 && (
          <select aria-label="Session this question is for" value={sid} onChange={(e) => setSid(e.target.value)}>
            <option value="">Not tied to a session</option>
            {sessions.map((s) => <option key={s.id} value={s.id}>{s.title}{s.date ? ` · ${day(s.date)}` : ""}</option>)}
          </select>
        )}
        <button type="button" className="btn btn-sm btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy || !text.trim()} onClick={async () => { if (await call("POST", { text, sessionId: sid })) { setText(""); setMsg("Added. It shows at the top of their notebook."); } }}>Add to their notebook</button>
        {msg && <span className="tiny muted" role="status">{msg}</span>}
      </div>

      {nb.prompts.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <strong className="small">Your questions</strong>
          {nb.prompts.map((p) => (
            <div key={p.id} className="row between small" style={{ gap: 10, alignItems: "baseline" }}>
              <span>{p.text}{p.sessionId && sName(p.sessionId) ? <span className="muted"> · {sName(p.sessionId)}</span> : null}</span>
              <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                <span className={`tag ${answered.has(p.id) ? "green" : ""}`}>{answered.has(p.id) ? "Started" : "Waiting"}</span>
                <button type="button" className="linkbtn tiny" disabled={busy} onClick={() => confirm("Remove this question from their notebook?") && call("DELETE", { promptId: p.id })}>Remove</button>
              </span>
            </div>
          ))}
          <span className="tiny muted">&ldquo;Started&rdquo; means they began a page for it. You&rsquo;ll only see what they wrote if they share it.</span>
        </div>
      )}

      <div className="stack" style={{ gap: 8 }}>
        <span className="row between" style={{ gap: 8 }}><strong className="small">Shared with you</strong><a className="small" href={`/admin/notebook?client=${clientId}`}>Open in my notebook &rarr;</a></span>
        {nb.entries.length === 0 ? <span className="small muted">Nothing shared yet.</span> : nb.entries.map((e) => (
          <details key={e.id} className="nb-shared">
            <summary>
              <strong>{e.title.trim() || "Untitled page"}</strong>
              <span className="tiny muted"> · shared {day(e.sharedAt ?? e.updatedAt)}{e.sessionId && sName(e.sessionId) ? ` · ${sName(e.sessionId)}` : ""}</span>
            </summary>
            {e.html ? <div className="small nb-mini nb-rich" style={{ margin: "8px 0 0" }} dangerouslySetInnerHTML={{ __html: e.html }} /> : <p className="small muted" style={{ margin: "8px 0 0" }}>No text yet.</p>}
          </details>
        ))}
      </div>
    </div>
  );
}

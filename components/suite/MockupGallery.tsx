"use client";

import { useState } from "react";
import { suitePost } from "./post";
import type { Mockup } from "@/lib/eventplan-def";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric" });
const PILL: Record<Mockup["status"], [string, string]> = { draft: ["", ""], shared: ["Ready for you", "wait"], approved: ["Approved", "done"], changes: ["Changes requested", "warn"] };

/** Mockups by space. The client approves the look or tells us what to change. */
export default function MockupGallery({ initial, spaces }: { initial: Mockup[]; spaces: string[] }) {
  const [mocks, setMocks] = useState(initial);
  const order = [...spaces, ...new Set(mocks.map((m) => m.space).filter((s) => !spaces.includes(s)))];
  const groups = order.map((s) => [s, mocks.filter((m) => m.space === s)] as const).filter(([, l]) => l.length);
  const loose = mocks.filter((m) => !m.space);
  if (!mocks.length) return <div className="st-empty"><span className="st-display">Your mockups are in the making</span>We will let you know the moment the first one is ready.</div>;
  return (
    <div className="stack" style={{ gap: 40 }}>
      {[...groups, ...(loose.length ? [["Other", loose] as const] : [])].map(([space, list]) => (
        <section key={space}>
          <div className="st-space-title"><h3>{space}</h3></div>
          {list.map((m) => <One key={m.id} m={m} onChange={(l) => setMocks(l)} />)}
        </section>
      ))}
    </div>
  );
}

function One({ m, onChange }: { m: Mockup; onChange: (l: Mockup[]) => void }) {
  const [i, setI] = useState(0);
  const [mode, setMode] = useState<"" | "changes" | "note">("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(body: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg("");
    try { const p = await suitePost({ mockup: { id: m.id, ...body } }); onChange(p.mockups); setText(""); setMode(""); setMsg(ok); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  const [label, tone] = PILL[m.status];
  return (
    <article className="st-mock">
      <div>
        <div className="stage">{m.images[i] ? <img src={m.images[i]} alt={`${m.title}, picture ${i + 1}`} /> : null}</div>
        {m.images.length > 1 && (
          <div className="thumbs">
            {m.images.map((u, j) => <button key={u} type="button" aria-pressed={i === j} onClick={() => setI(j)} aria-label={`Picture ${j + 1}`}><img src={u} alt="" /></button>)}
          </div>
        )}
      </div>
      <div className="side">
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          {m.version && <span className="st-eyebrow">{m.version}</span>}
          <span className={`st-pill ${tone}`}>{label}</span>
        </div>
        <h4>{m.title}</h4>
        {m.note && <p style={{ whiteSpace: "pre-line", color: "var(--st-ink-2)" }}>{m.note}</p>}

        {m.status === "shared" && mode === "" && (
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="st-btn solid sm" disabled={busy} onClick={() => send({ decision: "approved" }, "Approved. Thank you!")}>Approve this look</button>
            <button type="button" className="st-btn sm" onClick={() => setMode("changes")}>Request changes</button>
          </div>
        )}
        {mode !== "" && (
          <div className="stack" style={{ gap: 10 }}>
            <label className="st-field">{mode === "changes" ? "What would you like changed?" : "Your note"}<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} autoFocus /></label>
            <div className="row" style={{ gap: 10 }}>
              <button type="button" className="st-btn solid sm" disabled={busy || !text.trim()} onClick={() => send(mode === "changes" ? { decision: "changes", text } : { text }, mode === "changes" ? "Sent. We will share a new version soon." : "Sent.")}>Send</button>
              <button type="button" className="st-link small" onClick={() => setMode("")}>Cancel</button>
            </div>
          </div>
        )}
        {m.status !== "shared" && mode === "" && <button type="button" className="st-link small" style={{ alignSelf: "flex-start" }} onClick={() => setMode("note")}>Add a note</button>}
        {msg && <p className="st-saved" role="status" style={{ margin: 0 }}>{msg}</p>}

        {m.thread.length > 0 && (
          <div className="st-thread">
            {m.thread.map((n) => (
              <div key={n.id} className={n.by === "us" ? "us" : ""}>
                <span className="who">{n.by === "us" ? "Build & Bloom" : "You"} · {when(n.at)}</span>
                <p>{n.text}</p>
              </div>
            ))}
          </div>
        )}
        {m.decidedAt && m.status === "approved" && <span className="st-muted small">Approved {when(m.decidedAt)}</span>}
      </div>
    </article>
  );
}

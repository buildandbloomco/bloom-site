"use client";

import { useState } from "react";
import { suitePost } from "./post";
import type { Task } from "@/lib/eventplan-def";

const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Tasks for the client and for us. The client checks off their own. */
export default function ChecklistView({ initial, today }: { initial: Task[]; today: string }) {
  const [tasks, setTasks] = useState(initial);
  const [msg, setMsg] = useState("");
  async function toggle(t: Task, done: boolean) {
    setTasks((l) => l.map((x) => (x.id === t.id ? { ...x, done } : x)));
    try { const p = await suitePost({ task: { id: t.id, done } }); setTasks(p.tasks); } catch (e) { setMsg((e as Error).message); setTasks((l) => l.map((x) => (x.id === t.id ? { ...x, done: !done } : x))); }
  }
  const sorted = (l: Task[]) => [...l].sort((a, b) => Number(a.done) - Number(b.done) || (a.due || "9999").localeCompare(b.due || "9999"));
  const yours = sorted(tasks.filter((t) => t.owner !== "us"));
  const ours = sorted(tasks.filter((t) => t.owner === "us"));
  if (!tasks.length) return <div className="st-empty"><span className="st-display">Your checklist is coming</span>We will add the steps ahead as we plan together.</div>;
  const row = (t: Task, mine: boolean) => (
    <label key={t.id} className={`st-task ${t.done ? "done" : ""}`} style={{ cursor: mine ? "pointer" : "default" }}>
      <input type="checkbox" checked={t.done} disabled={!mine} onChange={(e) => toggle(t, e.target.checked)} />
      <span className="what">{t.title}{t.owner === "both" ? <span className="st-muted small"> · together</span> : null}</span>
      {t.due && <span className={`st-pill ${!t.done && t.due < today ? "warn" : ""}`}>{t.done ? "Done" : t.due < today ? `Was due ${day(t.due)}` : day(t.due)}</span>}
    </label>
  );
  return (
    <div className="st-grid-2" style={{ alignItems: "start" }}>
      <div className="st-card"><h3>For you</h3>{yours.length ? yours.map((t) => row(t, true)) : <p className="st-muted">Nothing for you right now.</p>}</div>
      <div className="st-card"><h3>On our side</h3>{ours.length ? ours.map((t) => row(t, false)) : <p className="st-muted">We will add our steps here.</p>}</div>
      {msg && <p className="st-saved" role="status">{msg}</p>}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Uploader from "@/components/admin/Uploader";
import ListEditor, { type Field } from "./ListEditor";
import {
  budgetSummary, EVENT_TYPES, inkOn, MODULES, MOCKUP_STATUS, modulesFor, SERVICE_MODULES, swatchColor, TABLE_SHAPES, VIBES,
  type EventPlan, type EventTable, type Mockup, type ModuleId, type Purchase, type Swatch, type Task, type TimelineItem, type Vendor,
} from "@/lib/eventplan-def";
import { money } from "@/lib/format";
import { newLocalId } from "./ids";

const TABS = [
  ["overview", "Overview"], ["design", "Design"], ["mockups", "Mockups"], ["budget", "Budget"], ["tables", "Tables"],
  ["timeline", "Timeline"], ["vendors", "Vendors"], ["checklist", "Checklist"], ["updates", "Updates & requests"],
] as const;
type Tab = (typeof TABS)[number][0];
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" });
const shortDay = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");

export default function EventPlanAdmin({ clientId, slug, initial, serviceIds, booked }: { clientId: string; slug: string; initial: EventPlan; serviceIds: string[]; booked: boolean }) {
  const [p, setP] = useState(initial);
  const [tab, setTab] = useState<Tab>("overview");
  const [msg, setMsg] = useState("");
  const folder = `events/${clientId}`;

  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (TABS.some(([t]) => t === h)) setTab(h as Tab);
    if (h === "requests") setTab("updates");
  }, []);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, "", `#${t}`); };

  async function send(body: Record<string, unknown>, ok = "Saved"): Promise<boolean> {
    setMsg("Saving...");
    const res = await fetch(`/api/admin/planning/${clientId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg(j.error || "Not saved."); return false; }
    setP(j); setMsg(ok);
    return true;
  }
  const list = (name: string) => ({
    onSave: (r: unknown) => send({ list: name, upsert: r }),
    onRemove: (id: string) => void send({ list: name, remove: id }, "Removed"),
    onMove: (id: string, dir: "up" | "down") => void send({ list: name, move: { id, dir } }),
  });

  const fromServices = new Set(modulesFor({ modules: {} }, serviceIds));
  const open = modulesFor(p, serviceIds);
  const b = budgetSummary(p);
  const spaceOpts = ["", ...p.spaces];
  const badge = (t: Tab) => {
    if (t === "mockups") { const n = p.mockups.filter((m) => m.status === "changes").length; return n ? <span className="tag rust" style={{ marginLeft: 6, padding: "1px 7px" }}>{n}</span> : null; }
    if (t === "updates") { const n = p.requests.filter((r) => r.status === "new").length; return n ? <span className="tag gold" style={{ marginLeft: 6, padding: "1px 7px" }}>{n}</span> : null; }
    return null;
  };

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="row between" style={{ gap: 12, flexWrap: "wrap" }}>
        <label className="row" style={{ gap: 8 }}>
          <input type="checkbox" style={{ width: "auto" }} checked={p.enabled} onChange={(e) => send({ enabled: e.target.checked }, e.target.checked ? "On. Their portal now opens to their event suite." : "Off. Their portal is back to the standard client portal.")} />
          <span><strong>Event suite is on</strong> <span className="small muted">Their portal opens to their event suite instead of the business portal.</span></span>
        </label>
        <span className="row" style={{ gap: 10 }}>
          <span className="small" role="status">{msg}</span>
          <a className="btn btn-sm btn-ghost" href={`/api/admin/clients/${clientId}/preview?to=/p/${slug}`} target="_blank" rel="noreferrer">See what they see &#8599;</a>
        </span>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map(([t, label]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => go(t)}>{label}{badge(t)}</button>)}
      </div>

      {tab === "overview" && <Overview p={p} send={send} folder={folder} fromServices={fromServices} open={open} booked={booked} />}
      {tab === "design" && <Design p={p} send={send} folder={folder} />}

      {tab === "mockups" && (
        <section className="panel">
          <div className="stack" style={{ gap: 4 }}>
            <h3>Mockups</h3>
            <p className="small muted" style={{ margin: 0 }}>Upload a mockup for each space. Keep it a draft while you work, then set it to &ldquo;Waiting for their review&rdquo; to share it. Use Version for options like Core and Enhanced. They can approve it or ask for changes, and you both can comment.</p>
          </div>
          {!open.includes("mockups") && <p className="banner warn" style={{ margin: 0 }}>Mockups are not part of what they booked, so they cannot see this section. Turn it on under Overview if you want to share these.</p>}
          <ListEditor<Mockup>
            rows={p.mockups} folder={folder} addLabel="Add a mockup" empty="No mockups yet."
            fields={[
              { key: "title", label: "Title", type: "text", placeholder: "Reception tables, Enhanced" },
              { key: "space", label: "Space", type: "select", options: spaceOpts },
              { key: "version", label: "Version", type: "text", placeholder: "Core, Enhanced, Option A", hint: "optional" },
              { key: "status", label: "Status", type: "select", options: ["draft", "shared", "approved", "changes"] },
              { key: "images", label: "Pictures", type: "images", hint: "the first one is the cover" },
              { key: "note", label: "What they are looking at", type: "long", placeholder: "Petal pink and plum linens, bud vase clusters around each cake stand, LED tapers." },
            ]}
            blank={() => ({ title: "", space: p.spaces[0] ?? "", version: "", status: "draft", images: [], note: "" })}
            render={(m) => <MockupRow m={m} onNote={(text) => send({ mockupNote: { id: m.id, text } }, "Comment sent.")} />}
            {...list("mockups")}
          />
          <p className="tiny muted" style={{ margin: 0 }}>Status options: draft (only you), shared (waiting for their review), approved, changes (changes requested).</p>
        </section>
      )}

      {tab === "budget" && (
        <section className="panel">
          <div className="row between" style={{ gap: 12, flexWrap: "wrap" }}>
            <div className="stack" style={{ gap: 4 }}>
              <h3>{p.budget.label || "Budget"} and purchases</h3>
              <p className="small muted" style={{ margin: 0 }}>Log each item as planned, then mark it purchased with what you actually paid (tax included) and the receipt. They see every line and the totals.</p>
            </div>
          </div>
          <div className="stat-tiles">
            <div className="panel"><span className="muted small">Budget</span><span className="v">{money(b.amount)}</span></div>
            <div className="panel"><span className="muted small">Spent</span><span className="v">{money(b.spent)}</span></div>
            <div className="panel"><span className="muted small">Still to buy</span><span className="v">{money(b.planned)}</span></div>
            <div className="panel"><span className="muted small">Left after planned</span><span className="v" style={{ color: b.afterPlanned < 0 ? "#9b2317" : undefined }}>{money(b.afterPlanned)}</span></div>
          </div>
          {b.amount === 0 && <p className="small muted" style={{ margin: 0 }}>Set the budget amount under Overview.</p>}
          <ListEditor<Purchase>
            rows={p.purchases} folder={folder} addLabel="Add a purchase" empty="Nothing logged yet."
            fields={[
              { key: "item", label: "Item", type: "text", placeholder: "Faux anthurium stems (pink, red, plum)" },
              { key: "space", label: "Space", type: "select", options: spaceOpts },
              { key: "store", label: "Store", type: "text", placeholder: "Amazon, Dollar Tree, Ross" },
              { key: "qty", label: "Qty", type: "number" },
              { key: "estimate", label: "Estimated total", type: "money" },
              { key: "actual", label: "Actual paid", type: "money", hint: "with tax" },
              { key: "status", label: "Status", type: "select", options: ["planned", "purchased", "returned"] },
              { key: "date", label: "Date bought", type: "date" },
              { key: "photo", label: "Photo of the item", type: "image" },
              { key: "receipt", label: "Receipt", type: "image" },
              { key: "note", label: "Note", type: "text", wide: true },
            ]}
            blank={() => ({ item: "", space: "", store: "", qty: 1, estimate: 0, actual: 0, status: "planned", date: "", photo: "", receipt: "", note: "" })}
            render={(x) => (
              <div className="row" style={{ gap: 12, flexWrap: "nowrap", alignItems: "center" }}>
                {x.photo ? <img src={x.photo} alt="" className="pl-thumb" /> : null}
                <div className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <strong>{x.item}{x.qty > 1 ? <span className="muted" style={{ fontWeight: 400 }}> × {x.qty}</span> : null}</strong>
                  <span className="small muted">{[x.space, x.store, x.status === "purchased" ? `Bought ${shortDay(x.date)}` : x.status === "returned" ? "Returned" : "Planned"].filter(Boolean).join(" · ")}{x.receipt ? " · " : ""}{x.receipt ? <a href={x.receipt} target="_blank" rel="noopener noreferrer">Receipt</a> : null}</span>
                </div>
                <strong style={{ marginLeft: "auto", whiteSpace: "nowrap" }} className={x.status === "returned" ? "muted" : ""}>{money(x.status === "purchased" ? x.actual || x.estimate : x.estimate)}</strong>
                {x.status === "planned" && <button type="button" className="btn btn-sm btn-ghost" onClick={() => send({ list: "purchases", upsert: { ...x, status: "purchased", actual: x.actual || x.estimate, date: x.date || new Date().toISOString().slice(0, 10) } }, "Marked purchased.")}>Bought</button>}
              </div>
            )}
            {...list("purchases")}
          />
          <PasteRows
            title="Paste from your budget spreadsheet"
            help="Copy rows from your sheet (Space, Item, Where to buy, Qty, Unit cost, Total) and paste them here. Each row is added as planned, using the Total."
            onAdd={(rows) => send({ bulkPurchases: rows.filter((c) => c.length >= 6 && c[1]).map((c) => ({ space: c[0], item: c[1], store: c[2], qty: Number(c[3]) || 1, estimate: Number(String(c[5]).replace(/[$,]/g, "")) || 0, status: "planned", note: c[7] ?? "" })) }, "Added.")}
          />
        </section>
      )}

      {tab === "tables" && (
        <section className="panel">
          <div className="stack" style={{ gap: 4 }}>
            <h3>Table design</h3>
            <p className="small muted" style={{ margin: 0 }}>Each table&rsquo;s linen, accent, and centerpiece. They see these as color cards.</p>
          </div>
          <div className="pl-tables">
            {p.tables.map((t) => (
              <div key={t.id} className="pl-table" style={{ background: swatchColor(t.linenHex), color: inkOn(t.linenHex) }}>
                <strong>{t.name}</strong>
                <span className="tiny">{t.shape}{t.seats ? ` · ${t.seats}` : ""}</span>
                {t.accentHex && <i style={{ background: t.accentHex }} />}
              </div>
            ))}
          </div>
          <ListEditor<EventTable>
            rows={p.tables} folder={folder} addLabel="Add a table" empty="No tables yet."
            fields={[
              { key: "name", label: "Name", type: "text", placeholder: "Table 1" },
              { key: "shape", label: "Shape", type: "select", options: TABLE_SHAPES },
              { key: "seats", label: "Seats", type: "number" },
              { key: "linen", label: "Linen color", type: "text", placeholder: "Petal pink" },
              { key: "linenHex", label: "Linen swatch", type: "color" },
              { key: "accent", label: "Accent (napkins)", type: "text", placeholder: "Deep plum" },
              { key: "accentHex", label: "Accent swatch", type: "color" },
              { key: "centerpiece", label: "Centerpiece", type: "long", placeholder: "Pink cake on a gold stand, two bud vases, two LED tapers" },
              { key: "note", label: "Note", type: "text", wide: true },
            ]}
            blank={() => ({ name: `Table ${p.tables.length + 1}`, shape: "Round", seats: 8, linen: "", linenHex: "", accent: "", accentHex: "", centerpiece: "", note: "" })}
            render={(t) => (
              <div className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
                <span className="pl-dot" style={{ background: swatchColor(t.linenHex) }} /><span className="pl-dot sm" style={{ background: swatchColor(t.accentHex) }} />
                <span><strong>{t.name}</strong> <span className="small muted">{t.shape}{t.seats ? `, ${t.seats} seats` : ""} · {[t.linen, t.accent].filter(Boolean).join(" with ")}</span></span>
              </div>
            )}
            {...list("tables")}
          />
          <PasteRows
            title="Paste your table color plan"
            help="Copy rows from your Table Color Plan (Table, Shape, Linen color, Napkin color, Notes). Swatches are filled in for the color names in their palette."
            onAdd={(rows) => {
              const hexFor = (name: string) => p.palette.find((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase())?.hex ?? "";
              return send({ bulkTables: rows.filter((c) => c.length >= 3).map((c) => ({ name: /^\d+$/.test(c[0]) ? `Table ${c[0]}` : c[0], shape: c[1] === "Long" ? "Long" : (TABLE_SHAPES as readonly string[]).includes(c[1]) ? c[1] : "Round", seats: 8, linen: c[2], linenHex: hexFor(c[2]), accent: c[3] ?? "", accentHex: hexFor(c[3] ?? ""), note: c[4] ?? "" })) }, "Tables added.");
            }}
          />
        </section>
      )}

      {tab === "timeline" && (
        <section className="panel">
          <div className="stack" style={{ gap: 4 }}>
            <h3>Timeline</h3>
            <p className="small muted" style={{ margin: 0 }}>Drop-off, setup, the day itself, and breakdown. Use the arrows to put it in order.</p>
          </div>
          <ListEditor<TimelineItem>
            rows={p.timeline} folder={folder} addLabel="Add a moment" empty="No timeline yet."
            fields={[
              { key: "day", label: "Day", type: "date" }, { key: "time", label: "Time", type: "text", placeholder: "7:30 AM" },
              { key: "title", label: "What happens", type: "text", placeholder: "Decor setup begins" }, { key: "who", label: "Who", type: "text", placeholder: "Build & Bloom crew" },
              { key: "detail", label: "Details", type: "long" },
            ]}
            blank={() => ({ day: p.details.date, time: "", title: "", detail: "", who: "" })}
            render={(t) => <span><strong>{t.time || "Any time"}</strong>{t.day ? <span className="small muted"> · {shortDay(t.day)}</span> : null} &nbsp;{t.title}{t.who ? <span className="small muted"> · {t.who}</span> : null}</span>}
            {...list("timeline")}
          />
        </section>
      )}

      {tab === "vendors" && (
        <section className="panel">
          <div className="stack" style={{ gap: 4 }}>
            <h3>Vendors</h3>
            <p className="small muted" style={{ margin: 0 }}>Everyone working the event. They can add vendors they booked themselves; those are marked.</p>
          </div>
          <ListEditor<Vendor>
            rows={p.vendors} folder={folder} addLabel="Add a vendor" empty="No vendors yet."
            fields={[
              { key: "role", label: "Role", type: "text", placeholder: "Baker, Caterer, DJ" }, { key: "name", label: "Business", type: "text" },
              { key: "contact", label: "Contact person", type: "text" }, { key: "phone", label: "Phone", type: "text" }, { key: "email", label: "Email", type: "text" },
              { key: "link", label: "Website or Instagram", type: "text", placeholder: "https://" }, { key: "arrival", label: "Arrives", type: "text", placeholder: "3:00 PM" },
              { key: "note", label: "Notes", type: "long" },
            ]}
            blank={() => ({ role: "", name: "", contact: "", phone: "", email: "", link: "", arrival: "", note: "" })}
            render={(v) => <span><strong>{v.role}</strong> · {v.name || "To book"}{v.by === "client" ? <span className="tag" style={{ marginLeft: 8 }}>Added by them</span> : null}{v.arrival ? <span className="small muted"> · arrives {v.arrival}</span> : null}</span>}
            {...list("vendors")}
          />
        </section>
      )}

      {tab === "checklist" && (
        <section className="panel">
          <div className="stack" style={{ gap: 4 }}>
            <h3>Planning checklist</h3>
            <p className="small muted" style={{ margin: 0 }}>Tasks for you, for them, or for both. They can check off their own.</p>
          </div>
          <ListEditor<Task>
            rows={p.tasks} folder={folder} addLabel="Add a task" empty="No tasks yet."
            fields={[{ key: "title", label: "Task", type: "text", wide: true }, { key: "due", label: "Due", type: "date" }, { key: "owner", label: "Who", type: "select", options: ["us", "client", "both"] }, { key: "done", label: "Done", type: "check" }]}
            blank={() => ({ title: "", due: "", owner: "us", done: false })}
            render={(t) => (
              <label className="row" style={{ gap: 10, fontWeight: 400, flexWrap: "nowrap" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={t.done} onChange={(e) => send({ list: "tasks", upsert: { ...t, done: e.target.checked } })} />
                <span style={t.done ? { textDecoration: "line-through", color: "var(--muted)" } : undefined}>{t.title}</span>
                <span className="small muted">{t.owner === "us" ? "You" : t.owner === "client" ? "Them" : "Both"}{t.due ? ` · ${shortDay(t.due)}` : ""}</span>
              </label>
            )}
            {...list("tasks")}
          />
        </section>
      )}

      {tab === "updates" && <Updates p={p} send={send} folder={folder} />}
    </div>
  );
}

function MockupRow({ m, onNote }: { m: Mockup; onNote: (t: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const s = MOCKUP_STATUS[m.status];
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row" style={{ gap: 12, flexWrap: "nowrap", alignItems: "center" }}>
        {m.images[0] ? <img src={m.images[0]} alt="" className="pl-thumb lg" /> : <span className="pl-thumb lg" />}
        <div className="stack" style={{ gap: 4 }}>
          <strong>{m.title}</strong>
          <span className="small muted">{[m.space, m.version, `${m.images.length} picture${m.images.length === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span>
          <span><span className={`tag ${s.tone}`}>{s.label}</span></span>
        </div>
      </div>
      {m.thread.length > 0 && (
        <div className="pl-thread">
          {m.thread.map((n) => <p key={n.id} className={`small ${n.by === "client" ? "them" : ""}`}><strong>{n.by === "client" ? "Them" : "You"}</strong> · <span className="muted">{when(n.at)}</span><br />{n.text}</p>)}
        </div>
      )}
      {m.status !== "draft" && (
        <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Reply to them about this mockup" aria-label="Reply" />
          <button type="button" className="btn btn-sm btn-ghost" disabled={!text.trim()} onClick={async () => { if (await onNote(text)) setText(""); }}>Send</button>
        </div>
      )}
    </div>
  );
}

function PasteRows({ title, help, onAdd }: { title: string; help: string; onAdd: (rows: string[][]) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const rows = text.split(/\r?\n/).map((l) => l.split("\t").map((c) => c.trim())).filter((c) => c.some(Boolean) && !/^(space|table|color)$/i.test(c[0]));
  return (
    <details className="pl-paste">
      <summary className="small" style={{ cursor: "pointer", fontWeight: 600 }}>{title}</summary>
      <p className="small muted" style={{ margin: "6px 0" }}>{help}</p>
      <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste rows here" aria-label={title} />
      <div className="row" style={{ gap: 10, marginTop: 8 }}>
        <button type="button" className="btn btn-sm btn-dark" disabled={!rows.length} onClick={async () => { if (await onAdd(rows)) setText(""); }}>Add {rows.length || ""} {rows.length === 1 ? "row" : "rows"}</button>
      </div>
    </details>
  );
}

type Send = (b: Record<string, unknown>, ok?: string) => Promise<boolean>;

function Overview({ p, send, folder, fromServices, open, booked }: { p: EventPlan; send: Send; folder: string; fromServices: Set<ModuleId>; open: ModuleId[]; booked: boolean }) {
  const [d, setD] = useState(p.details);
  const [budget, setBudget] = useState(p.budget);
  const [spaces, setSpaces] = useState(p.spaces.join(", "));
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setD((x) => ({ ...x, [k]: k === "guests" ? Number(e.target.value) || 0 : e.target.value }));
  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <h3>The event</h3>
        <div className="grid-3" style={{ gap: 14 }}>
          <label>Name in their portal<input type="text" value={d.title} onChange={set("title")} placeholder="Lyndzi & Noah" /></label>
          <label>Type<select value={d.type} onChange={set("type")}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Guests<input type="number" min={0} value={d.guests || ""} onChange={set("guests")} /></label>
          <label>Date<input type="date" value={d.date} onChange={set("date")} /></label>
          <label>Start time<input type="text" value={d.time} onChange={set("time")} placeholder="Ceremony at 5:00 PM" /></label>
          <label>Venue<input type="text" value={d.venue} onChange={set("venue")} /></label>
        </div>
        <div className="grid-3" style={{ gap: 14 }}>
          <label>Venue address<input type="text" value={d.address} onChange={set("address")} /></label>
          <label>Coordinator or planner<input type="text" value={d.coordinator} onChange={set("coordinator")} /></label>
          <label>Their contact<input type="text" value={d.coordinatorContact} onChange={set("coordinatorContact")} placeholder="Phone or email" /></label>
        </div>
        <label>A note to them at the top of their suite <span className="hint">optional</span><textarea rows={3} value={d.welcome} onChange={set("welcome")} placeholder="We are so honored to design your day. Everything for your decor lives here, from the first mockup to the last centerpiece." /></label>
        <div className="stack" style={{ gap: 8 }}>
          <span className="small" style={{ fontWeight: 600 }}>Cover photo <span className="hint">A wide picture for the top of their suite. Leave empty for a plain, elegant header.</span></span>
          {d.cover && <span className="row" style={{ gap: 10 }}><img src={d.cover} alt="" className="pl-thumb lg" style={{ width: 200 }} /><button type="button" className="linkbtn small" onClick={() => setD((x) => ({ ...x, cover: "" }))}>Remove</button></span>}
          <Uploader accept="image/png,image/jpeg,image/webp" folder={folder} label={d.cover ? "Replace cover" : "Upload a cover photo"} onDone={(url) => setD((x) => ({ ...x, cover: url }))} />
        </div>
        <div><button type="button" className="btn btn-sm btn-primary" onClick={() => send({ details: d })}>Save event details</button></div>
      </section>

      <div className="grid-2">
        <section className="panel">
          <h3>Budget</h3>
          <p className="small muted" style={{ margin: 0 }}>What you can spend on goods for them (not your fee). Purchases count against it.</p>
          <div className="grid-2" style={{ gap: 12 }}>
            <label>Amount<input type="number" min={0} step="0.01" value={budget.amount || ""} onChange={(e) => setBudget((x) => ({ ...x, amount: Number(e.target.value) || 0 }))} /></label>
            <label>Called<input type="text" value={budget.label} onChange={(e) => setBudget((x) => ({ ...x, label: e.target.value }))} /></label>
          </div>
          <label>Note to them <span className="hint">optional</span><input type="text" value={budget.note} onChange={(e) => setBudget((x) => ({ ...x, note: e.target.value }))} placeholder="Your $3,000 package includes $1,250 for decor." /></label>
          <div><button type="button" className="btn btn-sm btn-primary" onClick={() => send({ budget })}>Save budget</button></div>
        </section>
        <section className="panel">
          <h3>Spaces</h3>
          <p className="small muted" style={{ margin: 0 }}>Used to group mockups and purchases. Separate with commas.</p>
          <input type="text" value={spaces} onChange={(e) => setSpaces(e.target.value)} aria-label="Spaces" />
          <div><button type="button" className="btn btn-sm btn-primary" onClick={() => send({ spaces: spaces.split(",").map((s) => s.trim()).filter(Boolean) })}>Save spaces</button></div>
        </section>
      </div>

      {p.onAccept && Object.keys(p.onAccept).length > 0 && (
        <section className="panel" style={{ borderTopColor: "var(--gold)" }}>
          <h3>When they choose an option</h3>
          {Object.values(p.onAccept).map((o) => (
            <p key={o.label} className="small" style={{ margin: 0 }}>
              <strong>If they choose {o.label}:</strong> {o.budget !== null ? `the budget becomes ${money(o.budget)}` : "the budget stays the same"}{o.purchases.length ? ` and ${o.purchases.length} more ${o.purchases.length === 1 ? "item is" : "items are"} added to their purchases (${o.purchases.map((x) => x.item).slice(0, 4).join(", ")}${o.purchases.length > 4 ? ", and more" : ""})` : ""}.
            </p>
          ))}
          <p className="tiny muted" style={{ margin: 0 }}>This happens on its own the moment they accept, then this box goes away.</p>
        </section>
      )}

      <section className="panel">
        <h3>What their suite includes</h3>
        <p className="small muted" style={{ margin: 0 }}>Follows the services in their proposal. {booked ? "They have booked, so these are open to them now." : "Until they accept their proposal, only the Design Studio is open."} Change any part by hand here.</p>
        <div className="pl-modules">
          {MODULES.map((m) => {
            const v = p.modules[m.id] ?? "auto";
            return (
              <div key={m.id} className={`pl-module ${open.includes(m.id) ? "on" : ""}`}>
                <div className="stack" style={{ gap: 2 }}>
                  <strong>{m.label}</strong>
                  <span className="tiny muted">{m.id === "design" ? "Always open" : fromServices.has(m.id) ? "Included in their services" : "Not in their services"}</span>
                </div>
                {m.id !== "design" && (
                  <select value={v} aria-label={`${m.label} setting`} onChange={(e) => { const next = { ...p.modules }; if (e.target.value === "auto") delete next[m.id]; else next[m.id] = e.target.value as "on" | "off"; send({ modules: next }); }}>
                    <option value="auto">Follow services</option><option value="on">Always on</option><option value="off">Off</option>
                  </select>
                )}
              </div>
            );
          })}
        </div>
        <p className="tiny muted" style={{ margin: 0 }}>Services that open parts of the suite: {Object.keys(SERVICE_MODULES).join(", ")}.</p>
      </section>
    </div>
  );
}

function Design({ p, send, folder }: { p: EventPlan; send: Send; folder: string }) {
  const [palette, setPalette] = useState<Swatch[]>(p.palette);
  const [brief, setBrief] = useState(p.brief);
  const [link, setLink] = useState("");
  const [cap, setCap] = useState("");
  const toggle = (v: string) => send({ vibe: p.vibe.includes(v) ? p.vibe.filter((x) => x !== v) : [...p.vibe, v] });
  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <div className="row between" style={{ gap: 12, flexWrap: "wrap" }}>
          <h3>Their palette</h3>
          <span className="small muted">{p.briefSubmittedAt ? `They shared their vision on ${when(p.briefSubmittedAt)}` : "They have not sent their vision yet"}{p.briefSubmittedAt && <> · <button type="button" className="linkbtn small" onClick={() => send({ reopenBrief: true }, "Reopened for them.")}>Reopen it for them</button></>}</span>
        </div>
        <p className="small muted" style={{ margin: 0 }}>They can edit these too. Names here are matched when you paste a table plan.</p>
        <div className="pl-palette">
          {palette.map((s, i) => (
            <div key={s.id} className="pl-swatch">
              <input type="color" value={swatchColor(s.hex)} onChange={(e) => setPalette((x) => x.map((y, j) => (j === i ? { ...y, hex: e.target.value } : y)))} aria-label={`${s.name || "Color"} swatch`} />
              <input type="text" value={s.name} placeholder="Name" onChange={(e) => setPalette((x) => x.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} aria-label="Color name" />
              <input type="text" value={s.hex} onChange={(e) => setPalette((x) => x.map((y, j) => (j === i ? { ...y, hex: e.target.value.trim() } : y)))} aria-label="Hex code" />
              <button type="button" className="linkbtn tiny danger" onClick={() => setPalette((x) => x.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <button type="button" className="btn btn-sm btn-ghost" disabled={palette.length >= 16} onClick={() => setPalette((x) => [...x, { id: newLocalId(), name: "", hex: "#e8e1d6" }])}>Add a color</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => send({ palette }, "Palette saved.")}>Save palette</button>
        </div>
      </section>

      <section className="panel">
        <h3>The feel</h3>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {[...new Set([...VIBES, ...p.vibe])].map((v) => <button key={v} type="button" className={`pl-chip ${p.vibe.includes(v) ? "on" : ""}`} aria-pressed={p.vibe.includes(v)} onClick={() => toggle(v)}>{v}</button>)}
        </div>
        <div className="grid-2" style={{ gap: 14 }}>
          <label>Must-haves<textarea rows={4} value={brief.mustHaves} onChange={(e) => setBrief((x) => ({ ...x, mustHaves: e.target.value }))} /></label>
          <label>Please avoid<textarea rows={4} value={brief.avoid} onChange={(e) => setBrief((x) => ({ ...x, avoid: e.target.value }))} /></label>
        </div>
        <label>Ideas and notes<textarea rows={4} value={brief.notes} onChange={(e) => setBrief((x) => ({ ...x, notes: e.target.value }))} /></label>
        <div><button type="button" className="btn btn-sm btn-primary" onClick={() => send({ brief })}>Save</button></div>
      </section>

      <section className="panel">
        <h3>Inspiration board</h3>
        <div className="pl-inspo">
          {p.inspiration.map((i) => (
            <figure key={i.id}>
              {i.kind === "image" ? <img src={i.url} alt={i.caption || "Inspiration"} /> : <a className="pl-link" href={i.url} target="_blank" rel="noopener noreferrer">{new URL(i.url).hostname.replace(/^www\./, "")} &#8599;</a>}
              <figcaption className="tiny">{i.caption}{i.caption ? " · " : ""}<span className="muted">{i.by === "client" ? "From them" : "From you"}</span> · <button type="button" className="linkbtn tiny" onClick={() => send({ removeInspiration: i.id }, "Removed")}>Remove</button></figcaption>
            </figure>
          ))}
        </div>
        {p.inspiration.length === 0 && <p className="small muted" style={{ margin: 0 }}>Nothing pinned yet.</p>}
        <div className="grid-2" style={{ gap: 14, alignItems: "end" }}>
          <label>Caption <span className="hint">optional</span><input type="text" value={cap} onChange={(e) => setCap(e.target.value)} /></label>
          <Uploader multiple accept="image/png,image/jpeg,image/webp" folder={folder} label="Upload pictures" onDone={async (url) => { if (await send({ inspiration: { url, caption: cap } }, "Pinned.")) setCap(""); }} />
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a Pinterest, TikTok, or shop link https://" aria-label="Inspiration link" />
          <button type="button" className="btn btn-sm btn-dark" disabled={!link.trim()} onClick={async () => { if (await send({ inspiration: { url: link, caption: cap } }, "Pinned.")) { setLink(""); setCap(""); } }}>Add link</button>
        </div>
      </section>
    </div>
  );
}

function Updates({ p, send, folder }: { p: EventPlan; send: Send; folder: string }) {
  const [text, setText] = useState("");
  const [img, setImg] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  return (
    <div className="stack" style={{ gap: 18 }}>
      <section className="panel">
        <h3>Post an update</h3>
        <p className="small muted" style={{ margin: 0 }}>Short notes on progress. The newest shows on their suite&rsquo;s home page.</p>
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="The linens arrived and the colors are perfect. Your reception mockups are ready for you to review." aria-label="Update" />
        {img && <img src={img} alt="" className="pl-thumb lg" />}
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <Uploader accept="image/png,image/jpeg,image/webp" folder={folder} label={img ? "Replace picture" : "Add a picture"} onDone={setImg} />
          <button type="button" className="btn btn-sm btn-primary" disabled={!text.trim()} onClick={async () => { if (await send({ update: { text, image: img } }, "Posted.")) { setText(""); setImg(""); } }}>Post update</button>
        </div>
        {p.updates.map((u) => (
          <div className="file-row" key={u.id}>
            <div className="stack" style={{ gap: 2 }}>
              <span className="tiny muted">{when(u.at)}</span>
              <span style={{ whiteSpace: "pre-line" }}>{u.text}</span>
            </div>
            <button type="button" className="linkbtn small danger" onClick={() => send({ removeUpdate: u.id }, "Removed")}>Remove</button>
          </div>
        ))}
      </section>
      <section className="panel" id="requests">
        <h3>Requests to add services</h3>
        {p.requests.length === 0 && <p className="small muted" style={{ margin: 0 }}>None yet. They can ask from their suite. Add what you agree to their proposal, or record it as a payment line.</p>}
        {p.requests.map((r) => (
          <div key={r.id} className="stack" style={{ gap: 8, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
            <div className="row between" style={{ gap: 10 }}>
              <span><strong>{r.label}</strong> <span className="small muted">· {when(r.at)}</span></span>
              <select value={r.status} onChange={(e) => send({ request: { id: r.id, status: e.target.value } })} aria-label="Request status">
                <option value="new">New</option><option value="quoted">Quoted</option><option value="added">Added</option><option value="declined">Declined</option>
              </select>
            </div>
            {r.note && <span className="small">&ldquo;{r.note}&rdquo;</span>}
            <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
              <input type="text" value={replies[r.id] ?? r.reply} onChange={(e) => setReplies((x) => ({ ...x, [r.id]: e.target.value }))} placeholder="Your reply, with price and what is included" aria-label="Reply" />
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => send({ request: { id: r.id, reply: replies[r.id] ?? r.reply, status: r.status === "new" ? "quoted" : r.status } }, "Reply saved. They see it in their suite.")}>Save reply</button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

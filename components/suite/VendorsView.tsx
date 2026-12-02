"use client";

import { useState } from "react";
import { suitePost } from "./post";
import type { Vendor } from "@/lib/eventplan-def";

const blank = { role: "", name: "", contact: "", phone: "", email: "", link: "", arrival: "", note: "" };

/** Everyone working the event. The client can add vendors they booked themselves. */
export default function VendorsView({ initial }: { initial: Vendor[] }) {
  const [list, setList] = useState(initial);
  const [form, setForm] = useState<typeof blank & { id?: string } | null>(null);
  const [msg, setMsg] = useState("");
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...(f ?? blank), [k]: e.target.value }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { const p = await suitePost({ vendor: form }); setList(p.vendors); setForm(null); setMsg("Saved."); } catch (x) { setMsg((x as Error).message); }
  }
  async function remove(id: string) {
    if (!confirm("Remove this vendor?")) return;
    try { const p = await suitePost({ removeVendor: id }); setList(p.vendors); } catch (x) { setMsg((x as Error).message); }
  }
  return (
    <div className="stack" style={{ gap: 30 }}>
      {list.length === 0 ? <div className="st-empty"><span className="st-display">No vendors yet</span>Add the vendors you have booked, and we will add ours.</div> : (
        <div className="st-vendors">
          {list.map((v) => (
            <div key={v.id} className="st-vendor">
              <span className="st-eyebrow">{v.role}</span>
              <h4>{v.name || "To be booked"}</h4>
              {v.contact && <span>{v.contact}</span>}
              {v.phone && <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a>}
              {v.email && <a href={`mailto:${v.email}`}>{v.email}</a>}
              {v.link && <a href={v.link} target="_blank" rel="noopener noreferrer">Website &#8599;</a>}
              {v.arrival && <span className="st-muted small">Arrives {v.arrival}</span>}
              {v.note && <span className="st-muted small" style={{ whiteSpace: "pre-line" }}>{v.note}</span>}
              {v.by === "client" && (
                <span className="row" style={{ gap: 14, marginTop: 8 }}>
                  <button type="button" className="st-link small" onClick={() => setForm({ ...blank, ...v })}>Edit</button>
                  <button type="button" className="st-link small" onClick={() => remove(v.id)}>Remove</button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {form ? (
        <form className="st-card stack" style={{ gap: 16 }} onSubmit={save}>
          <h3>{form.id ? "Edit vendor" : "Add a vendor you booked"}</h3>
          <div className="st-grid-3">
            <label className="st-field">Role<input required value={form.role} onChange={set("role")} placeholder="Baker" /></label>
            <label className="st-field">Business<input value={form.name} onChange={set("name")} /></label>
            <label className="st-field">Contact<input value={form.contact} onChange={set("contact")} /></label>
            <label className="st-field">Phone<input value={form.phone} onChange={set("phone")} /></label>
            <label className="st-field">Email<input type="email" value={form.email} onChange={set("email")} /></label>
            <label className="st-field">Website<input type="url" value={form.link} onChange={set("link")} placeholder="https://" /></label>
          </div>
          <label className="st-field">Notes<textarea rows={3} value={form.note} onChange={set("note")} placeholder="What they are bringing, when they arrive, anything we should know" /></label>
          <div className="row" style={{ gap: 12 }}>
            <button className="st-btn solid sm">Save</button>
            <button type="button" className="st-link small" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div style={{ textAlign: "center" }}><button type="button" className="st-btn" onClick={() => setForm({ ...blank })}>Add a vendor</button></div>
      )}
      {msg && <p className="st-saved" role="status" style={{ textAlign: "center" }}>{msg}</p>}
    </div>
  );
}

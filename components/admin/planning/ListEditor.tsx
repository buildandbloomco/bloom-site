"use client";

import { useState } from "react";
import Uploader from "@/components/admin/Uploader";

export type FieldType = "text" | "long" | "number" | "money" | "date" | "select" | "color" | "image" | "images" | "check";
export interface Field { key: string; label: string; type: FieldType; options?: readonly string[]; hint?: string; placeholder?: string; wide?: boolean }
type Row = { id: string };

/** Add, edit, reorder, and remove rows of one list (purchases, tables, vendors...) */
export default function ListEditor<T extends Row>({
  rows, fields, blank, render, onSave, onRemove, onMove, folder, addLabel = "Add", empty = "Nothing here yet.",
}: {
  rows: T[];
  fields: Field[];
  blank: () => Partial<T>;
  render: (r: T) => React.ReactNode;
  onSave: (r: Partial<T>) => Promise<boolean>;
  onRemove: (id: string) => void;
  onMove?: (id: string, dir: "up" | "down") => void;
  folder: string;
  addLabel?: string;
  empty?: string;
}) {
  const [edit, setEdit] = useState<Partial<T> | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setEdit((d) => ({ ...(d ?? {}), [k]: v }) as Partial<T>);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    const ok = await onSave(edit);
    setBusy(false);
    if (ok) setEdit(null);
  }

  const input = (f: Field) => {
    const v = (edit as unknown as Record<string, unknown> | null)?.[f.key];
    switch (f.type) {
      case "long": return <textarea rows={3} value={String(v ?? "")} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />;
      case "number": return <input type="number" min={0} value={v === undefined || v === null ? "" : String(v)} onChange={(e) => set(f.key, e.target.value === "" ? "" : Number(e.target.value))} />;
      case "money": return <input type="number" min={0} step="0.01" value={v === undefined || v === null ? "" : String(v)} placeholder="0.00" onChange={(e) => set(f.key, e.target.value === "" ? "" : Number(e.target.value))} />;
      case "date": return <input type="date" value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)} />;
      case "select": return <select value={String(v ?? "")} onChange={(e) => set(f.key, e.target.value)}>{f.options?.map((o) => <option key={o} value={o}>{o || "None"}</option>)}</select>;
      case "check": return <input type="checkbox" style={{ width: "auto" }} checked={v === true} onChange={(e) => set(f.key, e.target.checked)} />;
      case "color": return (
        <span className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : "#e8e1d6"} onChange={(e) => set(f.key, e.target.value)} style={{ width: 52, height: 42, padding: 2 }} aria-label={f.label} />
          <input type="text" value={String(v ?? "")} placeholder="#f6a6cc" onChange={(e) => set(f.key, e.target.value.trim())} />
        </span>
      );
      case "image": return (
        <div className="stack" style={{ gap: 6 }}>
          {v ? <span className="row" style={{ gap: 10 }}><img src={String(v)} alt="" className="pl-thumb" /><button type="button" className="linkbtn small" onClick={() => set(f.key, "")}>Remove</button></span> : null}
          <Uploader accept="image/png,image/jpeg,image/webp,application/pdf" folder={folder} label={v ? "Replace" : "Upload"} onDone={(url) => set(f.key, url)} />
        </div>
      );
      case "images": {
        const list = Array.isArray(v) ? (v as string[]) : [];
        return (
          <div className="stack" style={{ gap: 8 }}>
            {list.length > 0 && (
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                {list.map((u, i) => (
                  <span key={u} className="stack" style={{ gap: 4, alignItems: "center" }}>
                    <img src={u} alt="" className="pl-thumb lg" />
                    <span className="row" style={{ gap: 8 }}>
                      {i > 0 && <button type="button" className="linkbtn tiny" onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set(f.key, n); }}>Move first</button>}
                      <button type="button" className="linkbtn tiny" onClick={() => set(f.key, list.filter((x) => x !== u))}>Remove</button>
                    </span>
                  </span>
                ))}
              </div>
            )}
            <Uploader accept="image/png,image/jpeg,image/webp" folder={folder} label="Add a picture" onDone={(url) => set(f.key, [...list, url])} />
          </div>
        );
      }
      default: return <input type="text" value={String(v ?? "")} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />;
    }
  };

  return (
    <div className="stack" style={{ gap: 14 }}>
      {rows.length === 0 ? <p className="small muted" style={{ margin: 0 }}>{empty}</p> : (
        <div className="pl-rows">
          {rows.map((r, i) => (
            <div key={r.id} className={`pl-row ${edit?.id === r.id ? "on" : ""}`}>
              <div style={{ flex: "1 1 auto", minWidth: 0 }}>{render(r)}</div>
              <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                {onMove && <>
                  <button type="button" className="linkbtn small" disabled={i === 0} onClick={() => onMove(r.id, "up")} aria-label="Move up">↑</button>
                  <button type="button" className="linkbtn small" disabled={i === rows.length - 1} onClick={() => onMove(r.id, "down")} aria-label="Move down">↓</button>
                </>}
                <button type="button" className="linkbtn small" onClick={() => setEdit({ ...r })}>Edit</button>
                <button type="button" className="linkbtn small danger" onClick={() => { if (confirm("Remove this? It cannot be undone.")) onRemove(r.id); }}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit ? (
        <form className="pl-form" onSubmit={save}>
          <strong className="small">{edit.id ? "Edit" : addLabel}</strong>
          <div className="pl-fields">
            {fields.map((f) => (
              <label key={f.key} className={f.wide || f.type === "long" || f.type === "images" ? "wide" : ""} style={f.type === "check" ? { flexDirection: "row", alignItems: "center", gap: 8 } : undefined}>
                {f.type === "check" && input(f)}
                <span>{f.label}{f.hint && <span className="hint"> · {f.hint}</span>}</span>
                {f.type !== "check" && input(f)}
              </label>
            ))}
          </div>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn btn-sm btn-primary" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
            <button type="button" className="linkbtn small" onClick={() => setEdit(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div><button type="button" className="btn btn-sm btn-dark" onClick={() => setEdit(blank())}>{addLabel}</button></div>
      )}
    </div>
  );
}

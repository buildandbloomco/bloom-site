import { getClient } from "@/lib/data";
import { newId } from "@/lib/crypto";
import { error, json, requireAdmin } from "@/lib/http";
import {
  cleanBrief, cleanDetails, cleanInspo, cleanModules, cleanPalette, cleanSpaces, cleanVibe, getEventPlan, image,
  LISTS, moveRow, removeRow, saveEventPlan, upsertRow,
} from "@/lib/eventplans";

type List = (typeof LISTS)[number];
const isList = (v: unknown): v is List => LISTS.includes(v as List);

// Everything you change in a client's event suite. One kind of change per call, so two open tabs never undo each other.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!(await getClient(id))) return error("Not found.", 404);
  const x = await req.json().catch(() => ({}));
  const p = await getEventPlan(id);

  if (typeof x.enabled === "boolean") p.enabled = x.enabled;
  if (x.details) p.details = cleanDetails({ ...p.details, ...x.details });
  if (x.budget && typeof x.budget === "object") {
    if (x.budget.amount !== undefined) p.budget.amount = Math.max(0, Math.min(10000000, Math.round((Number(x.budget.amount) || 0) * 100) / 100));
    if (typeof x.budget.label === "string") p.budget.label = x.budget.label.trim().slice(0, 60) || "Budget";
    if (typeof x.budget.note === "string") p.budget.note = x.budget.note.slice(0, 1000);
  }
  if (x.spaces) p.spaces = cleanSpaces(x.spaces);
  if (x.modules) p.modules = cleanModules(x.modules);
  if (x.palette) p.palette = cleanPalette(x.palette);
  if (x.vibe) p.vibe = cleanVibe(x.vibe);
  if (x.brief) p.brief = cleanBrief(x.brief, p.brief);
  if (x.reopenBrief === true) p.briefSubmittedAt = null;

  if (x.inspiration) {
    const i = cleanInspo(x.inspiration, "us");
    if (!i) return error("Add a picture or an https link.");
    if (p.inspiration.length >= 200) return error("The inspiration board is full. Remove a few first.");
    p.inspiration.unshift(i);
  }
  if (typeof x.removeInspiration === "string") p.inspiration = p.inspiration.filter((i) => i.id !== x.removeInspiration);

  if (isList(x.list)) {
    if (x.upsert) { const msg = upsertRow(p, x.list, x.upsert, "us"); if (msg) return error(msg); }
    if (x.remove) removeRow(p, x.list, x.remove);
    if (x.move) moveRow(p, x.list, x.move.id, x.move.dir);
  }
  // Many purchases at once, pasted from a spreadsheet
  if (Array.isArray(x.bulkPurchases)) {
    for (const row of x.bulkPurchases.slice(0, 200)) { const msg = upsertRow(p, "purchases", { ...row, id: undefined }, "us"); if (msg) return error(msg); }
  }
  if (Array.isArray(x.bulkTables)) {
    for (const row of x.bulkTables.slice(0, 60)) { const msg = upsertRow(p, "tables", { ...row, id: undefined }, "us"); if (msg) return error(msg); }
  }
  if (x.mockupNote &&typeof x.mockupNote.id === "string") {
    const m = p.mockups.find((r) => r.id === x.mockupNote.id);
    const text = String(x.mockupNote.text || "").trim().slice(0, 2000);
    if (m && text) m.thread.push({ id: newId(), at: new Date().toISOString(), by: "us", text });
  }

  if (x.update && String(x.update.text || "").trim()) p.updates = [{ id: newId(), at: new Date().toISOString(), text: String(x.update.text).trim().slice(0, 3000), image: image(x.update.image) }, ...p.updates].slice(0, 100);
  if (typeof x.removeUpdate === "string") p.updates = p.updates.filter((u) => u.id !== x.removeUpdate);
  if (x.request && typeof x.request.id === "string") {
    const r = p.requests.find((q) => q.id === x.request.id);
    if (r) {
      if (["new", "quoted", "added", "declined"].includes(x.request.status)) r.status = x.request.status;
      if (typeof x.request.reply === "string") r.reply = x.request.reply.slice(0, 2000);
    }
  }
  await saveEventPlan(id, p);
  return json(p);
}

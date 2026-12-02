import "server-only";
import { kv } from "./kv";
import { newId } from "./crypto";
import { isBlobUrl } from "./files-def";
import {
  blankDetails, blankPlan, MODULES, TABLE_SHAPES, VIBES,
  type EventPlan, type EventTable, type Inspo, type Mockup, type ModuleId, type Purchase, type Swatch, type Task, type TimelineItem, type Vendor,
} from "./eventplan-def";

const KEY = "bb:eventplans";

export async function getEventPlan(clientId: string): Promise<EventPlan> {
  const saved = (await kv().hget<EventPlan>(KEY, clientId)) ?? ({} as Partial<EventPlan>);
  const base = blankPlan();
  return { ...base, ...saved, details: { ...base.details, ...(saved.details ?? {}) }, budget: { ...base.budget, ...(saved.budget ?? {}) }, brief: { ...base.brief, ...(saved.brief ?? {}) }, modules: saved.modules ?? {} };
}
/** What the client's browser may see: no draft mockups */
export const forClient = (p: EventPlan): EventPlan => ({ ...p, mockups: p.mockups.filter((m) => m.status !== "draft") });
export async function saveEventPlan(clientId: string, p: EventPlan) { await kv().hset(KEY, clientId, p); }
export async function allEventPlans(): Promise<Record<string, EventPlan>> { return kv().hgetall<EventPlan>(KEY); }

// ---- Cleaning what the browser sends ----
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const num = (v: unknown, max = 10000000) => Math.max(0, Math.min(max, Math.round((Number(v) || 0) * 100) / 100));
const int = (v: unknown, max = 100000) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const hex = (v: unknown) => (/^#[0-9a-f]{6}$/i.test(String(v ?? "")) ? String(v).toLowerCase() : "");
const date = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : "");
const idOr = (v: unknown) => (/^[a-z0-9]{6,40}$/i.test(String(v ?? "")) ? String(v) : newId());
/** Any https link (Pinterest, TikTok, a shop page) */
export const link = (v: unknown) => { const s = str(v, 600); return /^https:\/\/[^\s<>"]+$/i.test(s) ? s : ""; };
/** Pictures must come from your own file storage */
export const image = (v: unknown) => { const s = str(v, 600); return isBlobUrl(s) ? s : ""; };

export function cleanDetails(raw: unknown): EventPlan["details"] {
  const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = blankDetails();
  return {
    type: str(x.type, 60) || d.type, title: str(x.title, 120), date: date(x.date), time: str(x.time, 40),
    venue: str(x.venue, 160), address: str(x.address, 300), guests: int(x.guests, 5000),
    coordinator: str(x.coordinator, 120), coordinatorContact: str(x.coordinatorContact, 200),
    cover: image(x.cover), welcome: str(x.welcome, 1200),
  };
}
export function cleanPalette(raw: unknown): Swatch[] {
  return (Array.isArray(raw) ? raw : []).slice(0, 16).map((s: Record<string, unknown>) => ({ id: idOr(s?.id), name: str(s?.name, 40), hex: hex(s?.hex) })).filter((s) => s.hex);
}
export const cleanVibe = (raw: unknown) => [...new Set((Array.isArray(raw) ? raw : []).map((v) => str(v, 30)).filter(Boolean))].slice(0, 12);
export const cleanBrief = (raw: unknown, prev: EventPlan["brief"]): EventPlan["brief"] => {
  const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    mustHaves: typeof x.mustHaves === "string" ? str(x.mustHaves, 4000) : prev.mustHaves,
    avoid: typeof x.avoid === "string" ? str(x.avoid, 4000) : prev.avoid,
    notes: typeof x.notes === "string" ? str(x.notes, 6000) : prev.notes,
  };
};
export function cleanInspo(raw: Record<string, unknown>, by: Inspo["by"]): Inspo | null {
  const img = image(raw.url);
  const url = img || link(raw.url);
  if (!url) return null;
  return { id: newId(), url, kind: img ? "image" : "link", caption: str(raw.caption, 300), by, at: new Date().toISOString() };
}
export const cleanSpaces = (raw: unknown) => [...new Set((Array.isArray(raw) ? raw : []).map((v) => str(v, 60)).filter(Boolean))].slice(0, 20);

/** Lists you edit one row at a time */
type ListName = "mockups" | "purchases" | "tables" | "timeline" | "vendors" | "tasks";
const CLEAN: { [K in ListName]: (x: Record<string, unknown>, prev?: EventPlan[K][number]) => EventPlan[K][number] } = {
  mockups: (x, prev?: Mockup) => ({
    id: idOr(x.id), title: str(x.title, 160) || "Untitled mockup", space: str(x.space, 60), version: str(x.version, 60),
    images: (Array.isArray(x.images) ? x.images : []).map(image).filter(Boolean).slice(0, 12), note: str(x.note, 3000),
    status: (["draft", "shared", "approved", "changes"].includes(String(x.status)) ? x.status : "draft") as Mockup["status"],
    thread: prev?.thread ?? [], at: prev?.at ?? new Date().toISOString(),
    decidedAt: x.status !== prev?.status && (x.status === "approved" || x.status === "changes") ? new Date().toISOString() : prev?.decidedAt ?? null,
  }),
  purchases: (x) => ({
    id: idOr(x.id), item: str(x.item, 200) || "Item", space: str(x.space, 60), store: str(x.store, 120), qty: int(x.qty, 100000) || 1,
    estimate: num(x.estimate), actual: num(x.actual),
    status: (["planned", "purchased", "returned"].includes(String(x.status)) ? x.status : "planned") as Purchase["status"],
    date: date(x.date), receipt: image(x.receipt), photo: image(x.photo), note: str(x.note, 1000),
  }),
  tables: (x): EventTable => ({
    id: idOr(x.id), name: str(x.name, 60) || "Table", shape: (TABLE_SHAPES as readonly string[]).includes(String(x.shape)) ? String(x.shape) : "Round",
    seats: int(x.seats, 100), linen: str(x.linen, 60), linenHex: hex(x.linenHex), accent: str(x.accent, 60), accentHex: hex(x.accentHex),
    centerpiece: str(x.centerpiece, 600), note: str(x.note, 600),
  }),
  timeline: (x): TimelineItem => ({ id: idOr(x.id), day: date(x.day), time: str(x.time, 30), title: str(x.title, 200) || "Moment", detail: str(x.detail, 1000), who: str(x.who, 120) }),
  vendors: (x, prev?: Vendor) => ({
    id: idOr(x.id), role: str(x.role, 80) || "Vendor", name: str(x.name, 160), contact: str(x.contact, 120), phone: str(x.phone, 40), email: str(x.email, 160),
    link: link(x.link), arrival: str(x.arrival, 80), note: str(x.note, 1000), by: prev?.by ?? (x.by === "client" ? "client" : "us"),
  }),
  tasks: (x): Task => ({ id: idOr(x.id), title: str(x.title, 300) || "Task", due: date(x.due), owner: (["us", "client", "both"].includes(String(x.owner)) ? x.owner : "us") as Task["owner"], done: x.done === true }),
};
const LIMIT: Record<ListName, number> = { mockups: 80, purchases: 400, tables: 120, timeline: 120, vendors: 60, tasks: 200 };
export const LISTS = Object.keys(CLEAN) as ListName[];

/** Add or change one row. Returns an error message, or "" when it worked. */
export function upsertRow(p: EventPlan, list: ListName, raw: unknown, by: "us" | "client" = "us"): string {
  if (!raw || typeof raw !== "object") return "Nothing to save.";
  const x: Record<string, unknown> = { ...(raw as Record<string, unknown>), ...(by === "client" ? { by: "client" } : {}) };
  const rows = p[list] as { id: string }[];
  const at = rows.findIndex((r) => r.id === x.id);
  if (at === -1 && rows.length >= LIMIT[list]) return "That list is full.";
  const clean = (CLEAN[list] as (x: Record<string, unknown>, prev?: unknown) => { id: string })(x, at >= 0 ? rows[at] : undefined);
  if (at >= 0) rows[at] = clean; else rows.push(clean);
  return "";
}
export function removeRow(p: EventPlan, list: ListName, id: unknown) {
  (p as unknown as Record<ListName, { id: string }[]>)[list] = (p[list] as { id: string }[]).filter((r) => r.id !== id);
}
export function moveRow(p: EventPlan, list: ListName, id: unknown, dir: unknown) {
  const rows = p[list] as { id: string }[];
  const i = rows.findIndex((r) => r.id === id);
  const j = i + (dir === "up" ? -1 : 1);
  if (i < 0 || j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
}

export function cleanModules(raw: unknown): EventPlan["modules"] {
  const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: EventPlan["modules"] = {};
  for (const m of MODULES) if (x[m.id] === "on" || x[m.id] === "off") out[m.id as ModuleId] = x[m.id] as "on" | "off";
  return out;
}
export const knownVibe = (v: string) => VIBES.includes(v);

/** When a client accepts a proposal option, apply what that option changes in their event suite (budget, extra items). Runs once. */
export async function applyAcceptedOption(clientId: string, optionId: string) {
  const p = await getEventPlan(clientId);
  if (!p.enabled || !p.onAccept) return;
  const chosen = p.onAccept[optionId];
  if (chosen) {
    if (chosen.budget !== null && chosen.budget >= 0) p.budget.amount = chosen.budget;
    if (chosen.budgetNote) p.budget.note = chosen.budgetNote;
    for (const row of chosen.purchases) upsertRow(p, "purchases", { ...row, id: undefined }, "us");
  }
  delete p.onAccept;
  await saveEventPlan(clientId, p);
}

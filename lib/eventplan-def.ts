/** The event suite: a private planning portal for event clients (decor, coordination, full planning). Safe to use in the browser. */

export const MODULES = [
  { id: "design", label: "Design Studio", blurb: "Your colors, inspiration, and ideas, gathered in one place." },
  { id: "mockups", label: "Mockups", blurb: "See each space before it is built, and approve the look." },
  { id: "budget", label: "Budget & Purchases", blurb: "Every purchase, what has been spent, and what remains." },
  { id: "tables", label: "Table Design", blurb: "Each table's colors, linens, and finishing details." },
  { id: "timeline", label: "Timeline", blurb: "Setup, the celebration, and breakdown, hour by hour." },
  { id: "vendors", label: "Vendors", blurb: "Everyone working your event, and how to reach them." },
  { id: "checklist", label: "Planning Checklist", blurb: "What is done, what comes next, and who is on it." },
] as const;
export type ModuleId = (typeof MODULES)[number]["id"];
export const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, (typeof MODULES)[number]>;
const ALL: ModuleId[] = MODULES.map((m) => m.id);

/** Which parts of the suite each service opens. Anything that starts with "evt-" counts as an event service. */
export const SERVICE_MODULES: Record<string, ModuleId[]> = {
  "evt-decor": ["design", "mockups", "budget", "tables", "timeline"],
  "evt-partial": ["design", "budget", "timeline", "vendors", "checklist"],
  events: ALL,
  "addon-dayof": ["timeline", "vendors"],
  "evt-add-rentals": ["vendors", "budget"],
  "evt-add-mockups": ["mockups"],
};
export const isEventService = (id: string) => id.startsWith("evt-") || id in SERVICE_MODULES;

export const EVENT_TYPES = ["Wedding", "Engagement", "Shower", "Birthday", "Anniversary", "Corporate", "Gala", "Retreat", "Celebration of life", "Other"];
export const VIBES = ["Colorful", "Modern", "Playful", "Elegant", "Romantic", "Garden", "Glam", "Minimal", "Vintage", "Boho", "Tropical", "Black tie", "Whimsical", "Moody", "Coastal", "Rustic", "Editorial", "Cultural"];
export const TABLE_SHAPES = ["Round", "Long", "Square", "Sweetheart", "Head", "Cocktail", "Display"] as const;
export const DEFAULT_SPACES = ["Ceremony", "Cocktail hour", "Reception", "Welcome"];

export interface EventDetails {
  type: string;
  /** How the event is named in the portal, e.g. "Lyndzi & Noah" */
  title: string;
  date: string;
  time: string;
  venue: string;
  address: string;
  guests: number;
  coordinator: string;
  coordinatorContact: string;
  /** Cover photo for the top of their portal */
  cover: string;
  /** A short personal note under their names */
  welcome: string;
}
export interface Swatch { id: string; name: string; hex: string }
export interface Inspo { id: string; url: string; kind: "image" | "link"; caption: string; by: "client" | "us"; at: string }
export interface Note { id: string; at: string; by: "client" | "us"; text: string }
export type MockupStatus = "draft" | "shared" | "approved" | "changes";
export interface Mockup { id: string; title: string; space: string; version: string; images: string[]; note: string; status: MockupStatus; thread: Note[]; at: string; decidedAt: string | null }
export type PurchaseStatus = "planned" | "purchased" | "returned";
export interface Purchase { id: string; item: string; space: string; store: string; qty: number; estimate: number; actual: number; status: PurchaseStatus; date: string; receipt: string; photo: string; note: string }
export interface EventTable { id: string; name: string; shape: string; seats: number; linen: string; linenHex: string; accent: string; accentHex: string; centerpiece: string; note: string }
export interface TimelineItem { id: string; day: string; time: string; title: string; detail: string; who: string }
export interface Vendor { id: string; role: string; name: string; contact: string; phone: string; email: string; link: string; arrival: string; note: string; by: "client" | "us" }
export interface Task { id: string; title: string; due: string; owner: "us" | "client" | "both"; done: boolean }
export interface EventUpdate { id: string; at: string; text: string; image: string }
export interface EventRequest { id: string; at: string; serviceId: string; label: string; note: string; status: "new" | "quoted" | "added" | "declined"; reply: string }

export interface EventPlan {
  enabled: boolean;
  details: EventDetails;
  spaces: string[];
  budget: {
    amount: number;
    /** What the budget covers, e.g. "Decor budget" */
    label: string;
    note: string;
  };
  palette: Swatch[];
  vibe: string[];
  brief: { mustHaves: string; avoid: string; notes: string };
  briefSubmittedAt: string | null;
  inspiration: Inspo[];
  mockups: Mockup[];
  purchases: Purchase[];
  tables: EventTable[];
  timeline: TimelineItem[];
  vendors: Vendor[];
  tasks: Task[];
  updates: EventUpdate[];
  requests: EventRequest[];
  /** Turn a part of the suite on or off by hand. Not set = follow their services. */
  modules: Partial<Record<ModuleId, "on" | "off">>;
  /** Changes that happen when they accept a proposal option, keyed by the option's id (for example, Enhanced raises the budget and adds items) */
  onAccept?: Record<string, OnAccept>;
}
export interface OnAccept { label: string; budget: number | null; budgetNote: string; purchases: Partial<Purchase>[] }

export const blankDetails = (): EventDetails => ({ type: "Wedding", title: "", date: "", time: "", venue: "", address: "", guests: 0, coordinator: "", coordinatorContact: "", cover: "", welcome: "" });
export const blankPlan = (): EventPlan => ({
  enabled: false, details: blankDetails(), spaces: [...DEFAULT_SPACES],
  budget: { amount: 0, label: "Decor budget", note: "" },
  palette: [], vibe: [], brief: { mustHaves: "", avoid: "", notes: "" }, briefSubmittedAt: null,
  inspiration: [], mockups: [], purchases: [], tables: [], timeline: [], vendors: [], tasks: [], updates: [], requests: [], modules: {},
});

/** The parts of the suite their services include, plus anything you turned on or off by hand. The Design Studio is always open. */
export function modulesFor(p: Pick<EventPlan, "modules">, serviceIds: string[]): ModuleId[] {
  const on = new Set<ModuleId>(["design"]);
  for (const id of serviceIds) for (const m of SERVICE_MODULES[id] ?? []) on.add(m);
  for (const [m, v] of Object.entries(p.modules ?? {}) as [ModuleId, "on" | "off"][]) {
    if (m === "design") continue;
    if (v === "on") on.add(m); else if (v === "off") on.delete(m);
  }
  return ALL.filter((m) => on.has(m));
}

const r2 = (n: number) => Math.round(n * 100) / 100;
/** Where the budget stands. Returned items do not count. */
export function budgetSummary(p: Pick<EventPlan, "budget" | "purchases">) {
  const live = p.purchases.filter((x) => x.status !== "returned");
  const spent = r2(live.filter((x) => x.status === "purchased").reduce((s, x) => s + (x.actual || x.estimate || 0), 0));
  const planned = r2(live.filter((x) => x.status === "planned").reduce((s, x) => s + (x.estimate || 0), 0));
  const amount = p.budget.amount || 0;
  const remaining = r2(amount - spent);
  const afterPlanned = r2(remaining - planned);
  const pct = amount > 0 ? Math.min(100, Math.round((spent / amount) * 100)) : 0;
  const plannedPct = amount > 0 ? Math.min(100 - pct, Math.round((planned / amount) * 100)) : 0;
  return { amount, spent, planned, remaining, afterPlanned, pct, plannedPct, count: live.length, bought: live.filter((x) => x.status === "purchased").length };
}

/** Whole days from today until the event (negative once it has passed) */
export function daysUntil(date: string, today: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
}

export const MOCKUP_STATUS: Record<MockupStatus, { label: string; tone: string }> = {
  draft: { label: "Draft (only you see it)", tone: "" },
  shared: { label: "Waiting for their review", tone: "gold" },
  approved: { label: "Approved", tone: "green" },
  changes: { label: "Changes requested", tone: "rust" },
};

/** A color name the browser can show, or a soft neutral */
export const swatchColor = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#e8e1d6");
/** Dark text on light colors, light text on dark ones */
export function inkOn(hex: string): string {
  const h = swatchColor(hex).slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? "#2a1d16" : "#fffaf2";
}

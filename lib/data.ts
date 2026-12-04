import "server-only";
import { kv } from "./kv";
import { codeIndex, encryptCode, generateCode, newId, normalizeCode } from "./crypto";
import { DEFAULT_CATALOG, DEFAULT_SETTINGS, NEW_ORG_SERVICES } from "./seed";
import type { Catalog, Client, PublicClient, Service, Settings } from "./types";
import { normalizeConsult } from "./consult";

const K = {
  seeded: "bb:seeded",
  settings: "bb:settings",
  catalog: "bb:catalog",
  clients: "bb:clients",
  codes: "bb:codes",
};

export const DEMO_CODE = "BLOOM-DEMO";

let seeding: Promise<void> | null = null;
async function ensureSeeded() {
  if (!seeding) {
    seeding = (async () => {
      if (await kv().get(K.seeded)) return;
      await kv().set(K.settings, DEFAULT_SETTINGS);
      await kv().set(K.catalog, DEFAULT_CATALOG);
      const demo = blankClient("Sample Client Co.", DEFAULT_SETTINGS);
      demo.slug = "sample-client";
      demo.contactName = "Jordan";
      demo.status = "draft";
      demo.welcome =
        "Thank you for making space to talk about what you are building. This portal holds everything for our work together: your package, your investment, add-ons, resources, and next steps. Take your time, and reach out with any questions.";
      demo.package = {
        title: "Strategy & Operations Foundations",
        summary:
          "A 3 month engagement to clarify your vision, design the systems that carry it, and set your team up to grow without burning out.",
        format: "3 month retainer",
        duration: "12 weeks",
        startDate: "",
        serviceIds: ["strategy", "operations"],
        customItems: [{ title: "Bi-weekly working sessions", detail: "Six 60-minute sessions with Jadon" }],
      };
      demo.investment = {
        total: 3000,
        retainer: 1000,
        lineItems: [
          { label: "Strategy & Capacity Consulting (3 months)", amount: 1800 },
          { label: "Operations setup and documentation", amount: 1200 },
        ],
        note: "Sample numbers. Edit or delete this client in Admin.",
      };
      demo.addOnIds = DEFAULT_CATALOG.services.filter((s) => s.kind === "addon").map((s) => s.id);
      await saveClient(demo);
      await setClientCode(demo, DEMO_CODE);
      await kv().set(K.seeded, true);
    })().catch((e) => {
      seeding = null;
      throw e;
    });
  }
  return seeding;
}

export function blankClient(name: string, settings: Settings): Client {
  const now = new Date().toISOString();
  return {
    id: newId(),
    slug: "",
    name,
    contactName: "",
    email: "",
    status: "draft",
    codeEnc: "",
    codeIndex: "",
    welcome: "",
    package: { title: "", summary: "", format: "", duration: "", startDate: "", serviceIds: [], customItems: [] },
    investment: { total: 0, retainer: 0, lineItems: [], note: "" },
    addOnIds: [],
    libraryIds: [],
    deliverables: [],
    updates: [],
    milestones: [],
    progressOverride: null,
    driveFolderUrl: "",
    consults: [],
    nextSteps: [...settings.defaultNextSteps],
    showBooking: true,
    notes: "",
    payments: [],
    requests: [],
    createdAt: now,
    updatedAt: now,
    lastViewedAt: null,
  };
}

/** Bring records saved by older versions up to date */
export function normalizeClient(c: Client): Client {
  if (!Array.isArray(c.deliverables)) {
    c.deliverables = (c.links ?? []).map((l) => ({
      id: newId(),
      title: l.title,
      type: guessType(l.url),
      url: l.url,
      note: l.note,
      status: "final" as const,
      date: (c.updatedAt || new Date().toISOString()).slice(0, 10),
      dueDate: "",
      group: "",
    }));
  }
  if (!Array.isArray(c.updates)) c.updates = [];
  if (!Array.isArray(c.milestones)) c.milestones = [];
  for (const d of c.deliverables) d.dueDate ??= "";
  if (c.progressOverride === undefined) c.progressOverride = null;
  if (typeof c.driveFolderUrl !== "string") c.driveFolderUrl = "";
  if (!Array.isArray(c.consults)) c.consults = [];
  c.consults = c.consults.map(normalizeConsult);
  if (c.tier !== "business" && c.tier !== "org") c.tier = "";
  if (c.billing !== "none") c.billing = "standard";
  delete c.links;
  return c;
}

export function guessType(url: string): Client["deliverables"][number]["type"] {
  const u = url.toLowerCase();
  if (u.includes("drive.google.com/drive/folders") || u.includes("dropbox.com/sh")) return "folder";
  if (u.includes("docs.google.com/presentation") || u.includes("canva.com")) return "presentation";
  if (u.includes("docs.google.com") || u.endsWith(".pdf")) return "document";
  if (u.includes("youtube.com") || u.includes("youtu.be") || u.includes("vimeo.com") || u.includes("loom.com")) return "video";
  if (u.includes("figma.com")) return "design";
  return "other";
}

export async function getSettings(): Promise<Settings> {
  await ensureSeeded();
  const saved = (await kv().get<Settings>(K.settings)) ?? ({} as Partial<Settings>);
  // Move to the buildandbloomcollective.com addresses: info@ for the business, jadon@ for alerts to you
  if (!saved.email || /buildandbloomnetwork|wix|gmail\.com/i.test(saved.email)) saved.email = "info@buildandbloomcollective.com";
  if (saved.notifyEmail === undefined) saved.notifyEmail = "jadon@buildandbloomcollective.com";
  return { ...DEFAULT_SETTINGS, ...saved, booking: { ...DEFAULT_SETTINGS.booking, ...(saved.booking ?? {}) } };
}
export async function saveSettings(s: Settings) {
  await kv().set(K.settings, s);
}

export async function getCatalog(): Promise<Catalog> {
  await ensureSeeded();
  await migrateV2();
  await migratePricing();
  await migrateSystems();
  await migrateSystemAddOns();
  await migrateMoneyAddOns();
  await migrateEventServices();
  const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
  // The shop and events now live on this site, not Wix
  for (const l of cat.library) {
    if (/buildandbloomcollective\.com\/category/.test(l.url)) { l.url = "/shop"; l.description = "Guides, workbooks, and tools from Build & Bloom. Anything you buy shows up right here."; l.priceLabel = "Varies"; }
    if (/buildandbloomcollective\.com\/event-list/.test(l.url)) { l.url = "/workshops"; l.description = "Community conversations, trainings, and gatherings."; }
  }
  for (const s of cat.services) {
    s.showOnSite ??= s.kind === "core";
    s.lane ??= "both";
    s.showPrice ??= s.kind === "addon";
    if (s.priceOrg === undefined) s.priceOrg = null;
  }
  for (const l of cat.library) l.showOnSite ??= l.kind !== "resource";
  return cat;
}

/** One-time update for the new positioning: adds the organizational wellness offers and new tagline */
let migrating: Promise<void> | null = null;
function migrateV2() {
  if (!migrating) {
    migrating = (async () => {
      if (await kv().get("bb:mig:v2")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      const add = NEW_ORG_SERVICES.filter((n) => !cat.services.some((s) => s.id === n.id));
      cat.services = [...add, ...cat.services];
      const lanes: Record<string, "orgs" | "business" | "both"> = { events: "business", strategy: "both", operations: "both", workshops: "both", integrated: "both" };
      for (const s of cat.services) if (!s.lane && lanes[s.id]) s.lane = lanes[s.id];
      await kv().set(K.catalog, cat);
      const settings = await kv().get<Settings>(K.settings);
      if (settings && settings.tagline === "Strategy, structure, and community care for Black entrepreneurs.") {
        settings.tagline = DEFAULT_SETTINGS.tagline;
        await kv().set(K.settings, settings);
      }
      await kv().set("bb:mig:v2", true);
    })().catch((e) => {
      migrating = null;
      throw e;
    });
  }
  return migrating;
}
/** One-time: add suggested small business and organization prices where a price was still blank */
export const SUGGESTED_PRICES: Record<string, { business: number | null; org: number | null; unit?: string }> = {
  masterclass: { business: 3000, org: 4500, unit: "3-session team program" },
  "org-assessment": { business: 2500, org: 6000, unit: "project" },
  strategy: { business: 2400, org: 4500, unit: "three-session plan" },
  operations: { business: 1500, org: 2800, unit: "per month" },
  workshops: { business: 1500, org: 2500, unit: "per session" },
  events: { business: 2500, org: 4000, unit: "per event, starting" },
  integrated: { business: null, org: null },
  "addon-intensive": { business: 350, org: 475 },
  "addon-sops": { business: 900, org: 1500 },
  "addon-offer": { business: 300, org: 400 },
  "addon-team-workshop": { business: 900, org: 1500 },
  "addon-checkin": { business: 200, org: 275 },
  "addon-dayof": { business: 800, org: 1200 },
};
let pricing: Promise<void> | null = null;
function migratePricing() {
  if (!pricing) {
    pricing = (async () => {
      if (await kv().get("bb:mig:pricing1")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      for (const s of cat.services) {
        const p = SUGGESTED_PRICES[s.id];
        if (!p) continue;
        if (s.price === null || s.price === undefined) { s.price = p.business; if (p.unit && p.business !== null) s.unit = p.unit; }
        if (s.priceOrg === null || s.priceOrg === undefined) s.priceOrg = p.org;
        // A la carte services and their prices go on the Services page
        if (s.kind === "addon") { s.showOnSite = true; s.showPrice = true; }
      }
      await kv().set(K.catalog, cat);
      await kv().set("bb:mig:pricing1", true);
    })().catch((e) => {
      pricing = null;
      throw e;
    });
  }
  return pricing;
}
/** One-time: add the custom portal and systems builds. Prices are suggestions you can change under Services. */
export const SYSTEMS_SERVICES: Service[] = [
  { id: "systems-landing", name: "Landing Page Build", kind: "core", lane: "both", active: true, showOnSite: true, showPrice: false, unit: "one time", price: 2000, priceOrg: 3250,
    description: "One branded page that explains what you do and turns visitors into inquiries, with a contact form and booking link, set up on your own domain." },
  { id: "systems-portal", name: "Proposal and Payment Portal", kind: "core", lane: "both", active: true, showOnSite: true, showPrice: false, unit: "one time", price: 5500, priceOrg: 8750,
    description: "Your own admin dashboard and client-facing proposals. Send a proposal, see when it is opened, and let clients accept, sign, and pay in one place." },
  { id: "systems-hub", name: "Full Operations Hub", kind: "core", lane: "both", active: true, showOnSite: true, showPrice: false, unit: "one time", price: 10250, priceOrg: 20000,
    description: "The complete system, designed around how your business runs: a private client portal, proposals, agreements, payments, calendar, follow-ups, and the tools your team uses every day." },
  { id: "addon-care-plan", name: "Systems Care Plan", kind: "addon", lane: "both", active: true, showOnSite: true, showPrice: true, unit: "per month", price: 275, priceOrg: null,
    description: "Ongoing care for a system we built: updates, small changes, fixes, and backups, so it keeps working as your business changes." },
];
let systems: Promise<void> | null = null;
function migrateSystems() {
  if (!systems) {
    systems = (async () => {
      if (await kv().get("bb:mig:systems1")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      const add = SYSTEMS_SERVICES.filter((n) => !cat.services.some((s) => s.id === n.id));
      const core = add.filter((s) => s.kind === "core"), extra = add.filter((s) => s.kind !== "core");
      const lastCore = cat.services.map((s) => s.kind).lastIndexOf("core");
      cat.services = [...cat.services.slice(0, lastCore + 1), ...core, ...cat.services.slice(lastCore + 1), ...extra];
      await kv().set(K.catalog, cat);
      await kv().set("bb:mig:systems1", true);
    })().catch((e) => {
      systems = null;
      throw e;
    });
  }
  return systems;
}
/** One-time: add-ons a client can request during a build. Prices are suggestions you can change under Services. */
const sysAdd = (id: string, name: string, description: string, price: number, priceOrg: number, unit = "one time"): Service => ({ id: `sysadd-${id}`, name, description, price, priceOrg, unit, kind: "addon", lane: "both", active: true, showOnSite: false, showPrice: true });
export const SYSTEM_ADDONS: Service[] = [
  sysAdd("page", "Extra page or section", "One more page on your site, written and designed to match.", 350, 500, "per page"),
  sysAdd("booking", "Online booking", "Let people see your open times and book without emailing back and forth.", 750, 1200),
  sysAdd("reminders", "Email invites and reminders", "Calendar invites, day-before reminders, and alerts to you when a client does something.", 500, 800),
  sysAdd("courses", "Courses or trainings", "Lessons, video, and a guided workbook your clients complete inside their portal.", 1500, 2500),
  sysAdd("shop", "Shop or digital products", "Sell downloads, guides, or products with card checkout.", 1200, 2000),
  sysAdd("staff", "Staff logins and roles", "Separate sign-ins for your team, with control over what each person can see.", 900, 1500),
  sysAdd("content", "Content calendar", "Plan and store your social posts, captions, and graphics in one place.", 600, 1000),
  sysAdd("training", "Team training session", "A live walkthrough for your staff, recorded so new hires can watch it later.", 300, 450, "per session"),
  sysAdd("rush", "Rush delivery", "Move your build to the front of the line. Timeline depends on the build.", 750, 1500),
];
let sysAddons: Promise<void> | null = null;
function migrateSystemAddOns() {
  if (!sysAddons) {
    sysAddons = (async () => {
      if (await kv().get("bb:mig:systems2")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      cat.services = [...cat.services, ...SYSTEM_ADDONS.filter((n) => !cat.services.some((s) => s.id === n.id))];
      await kv().set(K.catalog, cat);
      await kv().set("bb:mig:systems2", true);
    })().catch((e) => {
      sysAddons = null;
      throw e;
    });
  }
  return sysAddons;
}
/** One-time: Money add-ons. The Money tool itself stays included; these are for your time with it. */
export const MONEY_ADDONS: Service[] = [
  { id: "addon-money-setup", name: "Money Setup Session", kind: "addon", lane: "both", active: true, showOnSite: true, showPrice: true, unit: "per session", price: 350, priceOrg: 475,
    description: "A 90-minute working session to set up Money in your portal together: your income buckets, categories, first month of transactions, and your team. You leave organized and knowing exactly what to do each week. Financial organization, not bookkeeping, tax, or accounting advice." },
  { id: "addon-money-checkin", name: "Monthly Money Check-in", kind: "addon", lane: "both", active: true, showOnSite: true, showPrice: true, unit: "per month", price: 200, priceOrg: 275,
    description: "A standing monthly call where you share your Money with us and we walk through the month together: what came in and went out, whether your buckets are funded, where your budget drifted, and what your team costs. Financial organization, not bookkeeping, tax, or accounting advice. Your CPA or bookkeeper handles taxes and filings." },
];
let moneyAdd: Promise<void> | null = null;
function migrateMoneyAddOns() {
  if (!moneyAdd) {
    moneyAdd = (async () => {
      if (await kv().get("bb:mig:money1")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      const add = MONEY_ADDONS.filter((n) => !cat.services.some((s) => s.id === n.id));
      const at = cat.services.findIndex((s) => s.id === "addon-checkin");
      cat.services = at >= 0 ? [...cat.services.slice(0, at + 1), ...add, ...cat.services.slice(at + 1)] : [...cat.services, ...add];
      await kv().set(K.catalog, cat);
      await kv().set("bb:mig:money1", true);
    })().catch((e) => {
      moneyAdd = null;
      throw e;
    });
  }
  return moneyAdd;
}
/** One-time: event planning services and add-ons for the event suite. Prices are suggestions you can change under Services. */
const evt = (id: string, name: string, kind: Service["kind"], description: string, price: number | null, unit: string): Service => ({ id, name, kind, description, price, priceOrg: null, unit, lane: "both", active: true, showOnSite: false, showPrice: kind === "addon" });
export const EVENT_SERVICES: Service[] = [
  evt("evt-decor", "Event Decor & Design", "core", "A design concept for each space, mockups to approve, sourcing and purchasing within your decor budget, and full setup and breakdown on the day. Your portal shows every mockup, purchase, and dollar spent.", 1000, "per event, starting"),
  evt("evt-partial", "Partial Event Planning", "core", "We step in where you need us: design direction, budget tracking, vendor coordination, and a timeline for the day, with a shared checklist so nothing is missed.", 2500, "per event, starting"),
  evt("evt-add-mockups", "Additional Design Round", "addon", "Another round of mockups for a space, after the included revisions.", 150, "per round"),
  evt("evt-add-signage", "Signage & Stationery Design", "addon", "Welcome sign, seating chart, table numbers, menus, and bar signs designed to match your palette.", 350, "one time"),
  evt("evt-add-rentals", "Rental Sourcing & Coordination", "addon", "We source and book rentals such as furniture, linens, and lighting, and manage delivery and returns.", 300, "one time"),
  evt("evt-add-crew", "Extra Setup & Breakdown Crew", "addon", "An additional crew member for setup, moving decor between spaces, and breakdown.", 200, "per person"),
  evt("evt-add-rehearsal", "Rehearsal Coordination", "addon", "We run your rehearsal so everyone knows their places and cues.", 300, "one time"),
  evt("evt-add-favors", "Favor & Welcome Bag Assembly", "addon", "We source, assemble, and place favors or welcome bags.", 175, "one time"),
];
let eventSvcs: Promise<void> | null = null;
function migrateEventServices() {
  if (!eventSvcs) {
    eventSvcs = (async () => {
      if (await kv().get("bb:mig:events1")) return;
      const cat = (await kv().get<Catalog>(K.catalog)) ?? DEFAULT_CATALOG;
      const add = EVENT_SERVICES.filter((n) => !cat.services.some((s) => s.id === n.id));
      const core = add.filter((s) => s.kind === "core"), extra = add.filter((s) => s.kind !== "core");
      const after = cat.services.findIndex((s) => s.id === "events");
      const lastCore = after >= 0 ? after : cat.services.map((s) => s.kind).lastIndexOf("core");
      cat.services = [...cat.services.slice(0, lastCore + 1), ...core, ...cat.services.slice(lastCore + 1), ...extra];
      await kv().set(K.catalog, cat);
      await kv().set("bb:mig:events1", true);
    })().catch((e) => {
      eventSvcs = null;
      throw e;
    });
  }
  return eventSvcs;
}
export async function saveCatalog(c: Catalog) {
  await kv().set(K.catalog, c);
}

export async function listClients(): Promise<Client[]> {
  await ensureSeeded();
  const all = await kv().hgetall<Client>(K.clients);
  return Object.values(all).map(normalizeClient).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getClient(id: string): Promise<Client | null> {
  await ensureSeeded();
  const c = await kv().hget<Client>(K.clients, id);
  return c ? normalizeClient(c) : null;
}

export async function getClientBySlug(slug: string): Promise<Client | null> {
  const all = await listClients();
  return all.find((c) => c.slug === slug) ?? null;
}

export async function findClientByCode(code: string): Promise<Client | null> {
  await ensureSeeded();
  if (!normalizeCode(code)) return null;
  // "peony meadow 418" works the same as "PEONY-MEADOW-418"
  for (const tryCode of new Set([code, code.trim().replace(/[\s_]+/g, "-")])) {
    const id = await kv().hget<string>(K.codes, codeIndex(tryCode));
    if (id) return getClient(id);
  }
  return null;
}

export function slugify(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "client"
  );
}

export async function uniqueSlug(base: string, selfId?: string): Promise<string> {
  const all = await listClients();
  const taken = new Set(all.filter((c) => c.id !== selfId).map((c) => c.slug));
  let slug = slugify(base);
  let n = 2;
  while (taken.has(slug)) slug = `${slugify(base)}-${n++}`;
  return slug;
}

export async function saveClient(c: Client) {
  c.updatedAt = new Date().toISOString();
  await kv().hset(K.clients, c.id, c);
}

/** Touch without bumping updatedAt (used for "last viewed") */
export async function writeClientRaw(c: Client) {
  await kv().hset(K.clients, c.id, c);
}

export async function deleteClient(c: Client) {
  if (c.codeIndex) await kv().hdel(K.codes, c.codeIndex);
  if (c.aliasIndex) await kv().hdel(K.codes, c.aliasIndex);
  await kv().hdel(K.clients, c.id);
}

export class CodeTakenError extends Error {}

export async function setClientCode(c: Client, code: string) {
  const norm = normalizeCode(code);
  if (norm.length < 4) throw new Error("Access codes need at least 4 letters or numbers.");
  if (!/^[A-Z0-9-]+$/.test(norm)) throw new Error("Use only letters, numbers, and dashes in access codes.");
  const idx = codeIndex(norm);
  const owner = await kv().hget<string>(K.codes, idx);
  if (owner && owner !== c.id) throw new CodeTakenError("That access code is already used by another client.");
  if (c.codeIndex && c.codeIndex !== idx) await kv().hdel(K.codes, c.codeIndex);
  await kv().hset(K.codes, idx, c.id);
  c.codeIndex = idx;
  c.codeEnc = encryptCode(norm);
  await saveClient(c);
}

/** Give a client a new random code (and retire any extra code that also opened their portal). Returns the code. */
export async function newClientCode(c: Client): Promise<string> {
  if (c.aliasIndex) { await kv().hdel(K.codes, c.aliasIndex); delete c.aliasIndex; }
  for (let i = 0; i < 5; i++) {
    const code = generateCode();
    try { await setClientCode(c, code); return code; } catch { /* taken, try again */ }
  }
  return "";
}

export function toPublic(c: Client): PublicClient {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { codeEnc, codeIndex, aliasIndex, notes, ...rest } = c;
  return {
    ...rest,
    // Only sheets you chose to share, and never your private notes
    // The starting price only goes along when you chose to share it
    consults: c.consults.filter((x) => x.shared).map((x) => ({ ...x, privateNotes: "", prep: "", options: [], quote: x.quote.share ? x.quote : { ...x.quote, prices: {}, qty: {}, discount: 0, discountNote: "", note: "" } })),
  };
}

export function amountPaid(c: Client): number {
  return round2(c.payments.filter((p) => p.kind !== "addon").reduce((s, p) => s + (Number(p.amount) || 0), 0));
}

export function totalCollected(c: Client): number {
  return round2(c.payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const n = await kv().incr(`bb:rl:${key}`, windowSeconds);
  return n <= limit;
}

import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { kv } from "./kv";
import { GUIDES } from "./guides";
import { normalizeCode, safeEqual, sign, verify } from "./crypto";
import { DEFAULT_EVENTS, RESET_BREATH, RESET_CIRCLE, RESET_RETREAT_GUEST, eventOpen, type EventOffer, type EventTier } from "./event-def";

/** An event as stored: the guest-facing offer plus its room code, which never leaves the server except to admin */
export interface StoredEvent extends EventOffer { code: string }

const KEY = "bb:events";

export async function listEvents(): Promise<StoredEvent[]> {
  const saved = await kv().get<StoredEvent[]>(KEY);
  if (saved) {
    // One time: the Reset Circle is open to everyone, so its events say "people" instead of "women"
    if (!(await kv().get("bb:events:mig:community3"))) {
      const swaps: [string, string][] = [
        ["reconnect with yourself and other women,", "reconnect with yourself and others,"],
        ["A gentle, guided breath class for women who carry a lot,", "A gentle, guided breath class for anyone who carries a lot,"],
        ["Warm tea and time to connect with the women in the circle", "Warm tea and time to connect with others in the circle"],
      ];
      const fix = (t: string) => swaps.reduce((x, [a, b]) => x.split(a).join(b), t);
      const next = saved.map((e) => !e.slug.startsWith("reset-") ? e : {
        ...e, intro: fix(e.intro),
        tiers: e.tiers.map((t) => ({ ...t, tagline: fix(t.tagline), includes: t.includes.map(fix), next: t.next.map(fix) })),
      });
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:community3", true);
    }
    // One time: the Jan 30 retreat runs 10 AM to 5 PM and the regular seat is $222 (early bird stays as set)
    if (!(await kv().get("bb:events:mig:community2"))) {
      const SERIES = "The Reset Circle is becoming a monthly community, and this gathering is part of the series.";
      const withSeries = (intro: string) => (intro.includes("monthly community") ? intro : intro.replace(/^(Build & Bloom Collective x Peace on the Pond present[^.]*\.)\s*/, `$1 ${SERIES} `));
      const next = saved.map((e) => {
        if (e.slug === "reset-breath") return { ...e, intro: withSeries(e.intro) };
        if (e.slug !== "reset-circle") return e;
        return {
          ...e,
          intro: withSeries(e.intro),
          details: (e.details ?? "").replace("10:00 AM to 4:00 PM", "10:00 AM to 5:00 PM"),
          tiers: e.tiers.map((t) => (t.id === "seat" && t.price === 197 ? { ...t, price: 222 } : t)),
        };
      });
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:community2", true);
    }
    // One time: the Reset Circle becomes a community (Build & Bloom Collective x Peace on the Pond).
    // The retreat moves to Jan 30 with the early bird through Jan 16, and the Jan 16 breath class and its private full-seat offer are added.
    // Only the date, early-bird deadline, and wording move; your prices and seat counts stay as you set them.
    if (!(await kv().get("bb:events:mig:community1"))) {
      let next = saved.map((e) => {
        if (e.slug === "reset-circle") return { ...e, headline: RESET_CIRCLE.headline, details: RESET_CIRCLE.details, endsAt: RESET_CIRCLE.endsAt, libraryUntil: RESET_CIRCLE.libraryUntil,
          intro: e.intro.startsWith("Build & Bloom Collective x") ? e.intro : `Build & Bloom Collective x Peace on the Pond present the Reset Circle Retreat. ${e.intro}`,
          tiers: e.tiers.map((t) => (t.early ? { ...t, early: { ...t.early, until: RESET_CIRCLE.tiers[0].early!.until } } : t)) };
        if (e.slug === "reset-guests") return { ...e, endsAt: "2027-02-06T23:59:00-05:00", details: "For Reset Circle Retreat guests · through Saturday, February 6", tiers: e.tiers.map((t) => ({ ...t, next: t.next.map((n) => n.replace("Sessions run in late January and February.", "Sessions run in February and March.")) })) };
        return e;
      });
      const retreat = next.find((e) => e.slug === "reset-circle");
      const add: StoredEvent[] = [];
      if (!next.some((e) => e.slug === "reset-breath")) add.push({ ...RESET_BREATH, code: "BREATH" });
      if (!next.some((e) => e.slug === "reset-retreat-guest")) add.push({ ...RESET_RETREAT_GUEST, ...(retreat ? { intro: retreat.intro, image: retreat.image, tiers: [{ ...retreat.tiers[0], id: "breath-guest", name: "Breath class guest seat", tagline: RESET_RETREAT_GUEST.tiers[0].tagline, price: 157, early: undefined }] } : {}), code: "BREATH" });
      next = [...next, ...add];
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:community1", true);
    }
    // One time: Reset Circle guests get the Wellness Library through April 16, 2027 (90 days after the event)
    if (!(await kv().get("bb:events:mig:library1"))) {
      const LIB = RESET_CIRCLE.tiers[0].includes.find((x) => x.startsWith("Free access to the Wellness Library"))!;
      if (saved.some((e) => e.slug === "reset-circle")) {
        const next = saved.map((e) => e.slug !== "reset-circle" ? e : {
          ...e,
          libraryUntil: e.libraryUntil || RESET_CIRCLE.libraryUntil,
          tiers: e.tiers.map((t) => {
            if (t.id !== "seat" || t.includes.some((x) => x.includes("Wellness Library"))) return t;
            const at = t.includes.findIndex((x) => x.startsWith("A free 20-minute"));
            const inc = [...t.includes];
            inc.splice(at < 0 ? inc.length : at, 0, LIB);
            return { ...t, includes: inc };
          }),
        });
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:library1", true);
    }
    // One time: C.R.E.A.T.E. is over and no one bought from it, so it comes off the list
    if (!(await kv().get("bb:events:mig:nocreate1"))) {
      if (saved.some((e) => e.slug === "create")) {
        const next = saved.filter((e) => e.slug !== "create");
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:nocreate1", true);
    }
    // One time: The Right Yes joins the Reset Circle as an activity on the day and the take-home guide.
    // Only lines that still read the way they were written are changed, so your own edits stay.
    if (!(await kv().get("bb:events:mig:rightyes1"))) {
      const OLD_GIFT = "plus a complimentary digital product";
      const RELEASE = "A reflection and release practice to let go of what last year asked of you";
      const CHECK = "Your Bloom Check and a One Priority plan for the first 90 days of 2027";
      const [circleLine, checkLine] = RESET_CIRCLE.tiers[0].includes.filter((x) => x.startsWith("The Right Yes Circle") || x.startsWith(CHECK + ","));
      const giftLine = RESET_CIRCLE.tiers[0].includes.find((x) => x.startsWith("A take-home gift"))!;
      if (saved.some((e) => e.slug === "reset-circle")) {
        const next = saved.map((e) => e.slug !== "reset-circle" ? e : {
          ...e,
          guideSlugs: Array.from(new Set([...(e.guideSlugs ?? []), "right-yes"])),
          tiers: e.tiers.map((t) => {
            if (t.id !== "seat" || t.includes.some((x) => x.startsWith("The Right Yes Circle"))) return t;
            const inc = t.includes.flatMap((x) => x === RELEASE ? [x, circleLine] : x === CHECK ? [checkLine] : x.includes(OLD_GIFT) ? [giftLine] : [x]);
            return { ...t, includes: inc };
          }),
        });
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:rightyes1", true);
    }
    // One time: Reset Circle buyers get a guest pass, not a business client portal
    if (!(await kv().get("bb:events:mig:guest1"))) {
      if (saved.some((e) => e.slug === "reset-circle")) {
        const next = saved.map((e) => e.slug !== "reset-circle" ? e : { ...e, access: "guest" as const, tiers: e.tiers.map((t) => ({ ...t, next: t.next.map((n) => n.replace("follow-up call from your portal", "follow-up call from your guest pass")) })) });
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:guest1", true);
    }
    // One time: the Reset Circle early bird now ends Dec 15 instead of Dec 31 (only if it was still Dec 31)
    if (!(await kv().get("bb:events:mig:reset6"))) {
      const dec31 = new Date("2026-12-31T23:59:00-05:00").getTime();
      if (saved.some((e) => e.slug === "reset-circle" && e.tiers.some((t) => t.early && new Date(t.early.until).getTime() === dec31))) {
        const next = saved.map((e) => e.slug !== "reset-circle" ? e : { ...e, tiers: e.tiers.map((t) => t.early && new Date(t.early.until).getTime() === dec31 ? { ...t, early: { ...t.early, until: "2026-12-15T23:59:00-05:00" } } : t) });
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:reset6", true);
    }
    // One time: Jadon kept the early bird through Dec 31, so move it back from Dec 15 (only if it is still Dec 15)
    if (!(await kv().get("bb:events:mig:earlybird31"))) {
      const dec15 = new Date("2026-12-15T23:59:00-05:00").getTime();
      if (saved.some((e) => e.slug === "reset-circle" && e.tiers.some((t) => t.early && new Date(t.early.until).getTime() === dec15))) {
        const next = saved.map((e) => e.slug !== "reset-circle" ? e : { ...e, tiers: e.tiers.map((t) => t.early && new Date(t.early.until).getTime() === dec15 ? { ...t, early: { ...t.early, until: "2026-12-31T23:59:00-05:00" } } : t) });
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:earlybird31", true);
    }
    // One time: the Reset Circle is a public event, so guests never need a room code
    if (!(await kv().get("bb:events:mig:reset5"))) {
      if (saved.some((e) => e.slug === "reset-circle" && !e.open)) {
        const next = saved.map((e) => (e.slug === "reset-circle" ? { ...e, open: true } : e));
        await kv().set(KEY, next);
        saved.splice(0, saved.length, ...next);
      }
      await kv().set("bb:events:mig:reset5", true);
    }
    // One time: add the November workshop events to a list you already saved
    if (!(await kv().get("bb:events:mig:workshop1"))) {
      const add = DEFAULT_EVENTS.filter((e) => ["build-it-workshop", "build-it-next-step"].includes(e.slug) && !saved.some((x) => x.slug === e.slug));
      const next = [...saved, ...add.map((e) => ({ ...e, active: e.active !== false, code: "BLOOM" }))];
      await kv().set(KEY, next);
      await kv().set("bb:events:mig:workshop1", true);
      return next;
    }
    // One time: Reset Circle mentions time on the 10-acre estate
    if (!(await kv().get("bb:events:mig:estate1"))) {
      const next = saved.map((e) => (e.slug === "reset-circle" ? { ...e, intro: RESET_CIRCLE.intro, tiers: e.tiers.map((t) => (t.id === "seat" ? { ...t, includes: RESET_CIRCLE.tiers[0].includes } : t)) } : e));
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:estate1", true);
      await kv().set("bb:events:mig:mirror1", true);
      await kv().set("bb:events:mig:soundbowl1", true);
    }
    // One time: Reset Circle gets the sound bath and mirror affirmation wording
    if (!(await kv().get("bb:events:mig:mirror1"))) {
      const next = saved.map((e) => (e.slug === "reset-circle" ? { ...e, intro: RESET_CIRCLE.intro, tiers: e.tiers.map((t) => (t.id === "seat" ? { ...t, includes: RESET_CIRCLE.tiers[0].includes } : t)) } : e));
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:mirror1", true);
      await kv().set("bb:events:mig:soundbowl1", true);
    }
    // One time: add the sound bowl meditation and the take-home gift to the Reset Circle
    if (!(await kv().get("bb:events:mig:soundbowl1"))) {
      const next = saved.map((e) => (e.slug === "reset-circle" ? { ...e, intro: RESET_CIRCLE.intro, tiers: e.tiers.map((t) => (t.id === "seat" ? { ...t, includes: RESET_CIRCLE.tiers[0].includes } : t)) } : e));
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:soundbowl1", true);
    }
    // One time: seats for the Reset Circle can be given as gifts
    if (!(await kv().get("bb:events:mig:gift1"))) {
      const next = saved.map((e) => (e.slug === "reset-circle" ? { ...e, giftable: true } : e));
      await kv().set(KEY, next); saved.splice(0, saved.length, ...next);
      await kv().set("bb:events:mig:gift1", true);
    }
    // One time: the Reset Circle moved to Saturday, Jan 16, 2027 (full day, $157 early bird, $197), and the guest offer moved with it
    if (!(await kv().get("bb:events:mig:reset4"))) {
      const next = saved.map((e) => {
        if (e.slug === "reset-circle") return { ...e, ...RESET_CIRCLE, code: e.code, active: e.active !== false };
        if (e.slug === "reset-guests") return { ...e, endsAt: "2027-01-23T23:59:00-05:00", details: "For Reset Circle guests · through Saturday, January 23", tiers: e.tiers.map((t) => ({ ...t, next: t.next.map((n) => n.replace("Sessions run in January.", "Sessions run in late January and February.")) })) };
        return e;
      });
      if (saved.some((e) => e.slug === "reset-circle")) { await kv().set(KEY, next); saved.splice(0, saved.length, ...next); }
      await kv().set("bb:events:mig:reset4", true);
      await kv().set("bb:events:mig:reset3", true);
    }
    // One time: Reset Circle price update ($35 early bird, then $45), only if the prices were not already changed in admin
    if (!(await kv().get("bb:events:mig:reset3")) && saved.some((e) => e.slug === "reset-circle")) {
      const next = saved.map((e) => e.slug !== "reset-circle" ? e : { ...e, tiers: e.tiers.map((t) => t.id === "seat" && t.price === 40 && t.early?.price === 30 ? { ...t, price: 45, early: { ...t.early, price: 35 } } : t) });
      await kv().set(KEY, next);
      await kv().set("bb:events:mig:reset3", true);
      saved.splice(0, saved.length, ...next);
    }
    // One time: add the private guest offer for Reset Circle attendees
    if (!(await kv().get("bb:events:mig:reset2"))) {
      const add = DEFAULT_EVENTS.filter((e) => e.slug === "reset-guests" && !saved.some((x) => x.slug === e.slug));
      const next = [...saved, ...add.map((e) => ({ ...e, active: e.active !== false, code: "RESET" }))];
      await kv().set(KEY, next);
      await kv().set("bb:events:mig:reset2", true);
      if (await kv().get("bb:events:mig:reset1")) return next;
      saved.splice(0, saved.length, ...next);
    }
    // One time: add the Dec 5 Reset Circle and turn off the Nov 14 virtual workshop it replaces
    if (!(await kv().get("bb:events:mig:reset1"))) {
      const add = DEFAULT_EVENTS.filter((e) => e.slug === "reset-circle" && !saved.some((x) => x.slug === e.slug));
      const next = [...saved.map((e) => (e.slug === "build-it-workshop" ? { ...e, active: false } : e)), ...add.map((e) => ({ ...e, active: e.active !== false, code: "BLOOM" }))];
      await kv().set(KEY, next);
      await kv().set("bb:events:mig:reset1", true);
      return next;
    }
    return saved;
  }
  return DEFAULT_EVENTS.map((e) => ({ ...e, active: e.active !== false, code: process.env[`EVENT_CODE_${e.slug.toUpperCase()}`] || (e.slug === "reset-guests" ? "RESET" : e.slug.startsWith("reset-breath") || e.slug === "reset-retreat-guest" ? "BREATH" : "BLOOM") }));
}
export async function saveEvents(list: StoredEvent[]) { await kv().set(KEY, list); }
export async function getEvent(slug: string): Promise<StoredEvent | null> {
  return (await listEvents()).find((e) => e.slug === slug) ?? null;
}

/** What guests are allowed to see: no room code, only active tiers */
export function publicEvent(e: StoredEvent): EventOffer {
  const { code: _code, ...rest } = e;
  void _code;
  return { ...rest, tiers: rest.tiers.filter((t) => t.active !== false) };
}

const cookieName = (slug: string) => `bb_ev_${slug}`;
// Changing the room code signs everyone out of the page
const stamp = (e: StoredEvent) => `${e.slug}:${crypto.createHash("sha256").update(normalizeCode(e.code)).digest("hex").slice(0, 10)}`;

export function checkEventCode(e: StoredEvent, code: string): boolean {
  return !!e.code && safeEqual(normalizeCode(code), normalizeCode(e.code));
}

export async function grantEvent(e: StoredEvent) {
  const secs = Math.max(60, Math.ceil((new Date(e.endsAt).getTime() - Date.now()) / 1000) + 3600);
  (await cookies()).set(cookieName(e.slug), sign(stamp(e), secs), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: secs });
}

/** The event as guests see it, if it is open and this browser entered the current room code */
export async function eventAccess(slug: string): Promise<EventOffer | null> {
  const e = await getEvent(slug);
  if (!e || !eventOpen(e)) return null;
  if (e.open) return publicEvent(e);
  return verify((await cookies()).get(cookieName(slug))?.value) === stamp(e) ? publicEvent(e) : null;
}

/* ---------- Cleaning what admin sends ---------- */
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const money = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; return Number.isFinite(n) && n > 0 ? n : 0; };
const lines = (v: unknown, max = 12) => (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((x) => str(x, 400)).filter(Boolean).slice(0, max);
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);

function cleanTier(t: Record<string, unknown>, i: number, serviceIds: Set<string>): EventTier | string {
  const name = str(t.name, 80);
  if (!name) return `Tier ${i + 1} needs a name.`;
  const price = money(t.price);
  if (!price) return `${name} needs a price above $0.`;
  const was = money(t.was), deposit = money(t.deposit);
  const e = (t.early && typeof t.early === "object" ? t.early : {}) as Record<string, unknown>;
  const earlyPrice = money(e.price), until = str(e.until, 40);
  let early: EventTier["early"];
  if (earlyPrice) {
    if (earlyPrice >= price) return `${name}: the decide-today price must be lower than the event price.`;
    if (Number.isNaN(new Date(until).getTime())) return `${name}: choose when the decide-today price ends.`;
    early = { price: earlyPrice, until: new Date(until).toISOString() };
  }
  if (deposit && deposit >= (early?.price ?? price)) return `${name}: the deposit must be less than the price.`;
  return {
    id: slugify(str(t.id, 40)) || `tier-${i + 1}`,
    name, tagline: str(t.tagline, 160), price,
    ...(early ? { early } : {}),
    ...(was > price ? { was } : {}),
    includes: lines(t.includes),
    serviceIds: (Array.isArray(t.serviceIds) ? t.serviceIds : []).map(String).filter((x) => serviceIds.has(x)).slice(0, 12),
    ...(deposit ? { deposit, depositNote: str(t.depositNote, 300) } : {}),
    featured: t.featured === true,
    agreement: t.agreement === true,
    next: lines(t.next, 6),
    active: t.active !== false,
    ...(Number(t.spots) > 0 ? { spots: Math.min(999, Math.floor(Number(t.spots))), pool: slugify(str(t.pool, 40)) || `${slugify(name)}-spots` } : {}),
    ...(t.depositOnly === true && deposit ? { depositOnly: true } : {}),
    ...(t.fromPrice === true ? { fromPrice: true } : {}),
    ...(["systems-landing", "systems-portal", "systems-hub"].includes(String(t.build)) ? { build: t.build as EventTier["build"] } : {}),
  };
}

const guideSlugs = (v: unknown) => (Array.isArray(v) ? v.map(String) : []).filter((s) => GUIDES.some((g) => g.slug === s));

export function cleanEvents(input: unknown, serviceIds: Set<string>): StoredEvent[] | string {
  if (!Array.isArray(input)) return "Nothing to save.";
  const out: StoredEvent[] = [];
  const seen = new Set<string>();
  for (const raw of input.slice(0, 30) as Record<string, unknown>[]) {
    const name = str(raw.name, 80);
    if (!name) return "Every event needs a name.";
    const slug = slugify(str(raw.slug, 40) || name);
    if (!slug) return `${name} needs a web address.`;
    if (seen.has(slug)) return `Two events use the address /event/${slug}. Change one.`;
    seen.add(slug);
    const endsAt = str(raw.endsAt, 40);
    if (Number.isNaN(new Date(endsAt).getTime())) return `${name} needs a closing date and time.`;
    const code = str(raw.code, 40);
    // Public events need no room code
    if (raw.open !== true && normalizeCode(code).length < 3) return `${name} needs a room code of at least 3 characters.`;
    const tiers: EventTier[] = [];
    const ids = new Set<string>();
    for (const [i, t] of (Array.isArray(raw.tiers) ? raw.tiers : []).slice(0, 8).entries()) {
      const c = cleanTier(t as Record<string, unknown>, i, serviceIds);
      if (typeof c === "string") return `${name}: ${c}`;
      while (ids.has(c.id)) c.id = `${c.id}-2`;
      ids.add(c.id);
      tiers.push(c);
    }
    if (!tiers.length) return `${name} needs at least one offer.`;
    out.push({ slug, name, endsAt: new Date(endsAt).toISOString(), intro: str(raw.intro, 600), tiers, active: raw.active !== false, code, ...(raw.open === true ? { open: true } : {}), ...(str(raw.headline, 140) ? { headline: str(raw.headline, 140) } : {}), ...(str(raw.details, 200) ? { details: str(raw.details, 200) } : {}), ...(/^(\/|https:\/\/)\S+$/.test(str(raw.image, 300)) ? { image: str(raw.image, 300) } : {}), ...(raw.giftable === true ? { giftable: true } : {}), ...(raw.access === "guest" ? { access: "guest" as const } : {}), ...(guideSlugs(raw.guideSlugs).length ? { guideSlugs: guideSlugs(raw.guideSlugs) } : {}), ...(/^\d{4}-\d{2}-\d{2}$/.test(str(raw.libraryUntil, 10)) ? { libraryUntil: str(raw.libraryUntil, 10) } : {}) });
  }
  return out;
}

/* ---------- Limited spots, shared across events by pool name ---------- */
type Hold = { ref: string; clientId: string; at: string; event: string };
const poolKey = (pool: string) => `bb:spots:${pool}`;
export async function spotHolds(pool: string): Promise<Hold[]> { return (await kv().get<Hold[]>(poolKey(pool))) ?? []; }
export async function spotsLeft(t: EventTier): Promise<number | null> {
  if (!t.spots || !t.pool) return null;
  return Math.max(0, t.spots - (await spotHolds(t.pool)).length);
}
/** Count a spot once per payment or Zelle notice */
export async function takeSpot(pool: string, h: Hold) {
  const list = await spotHolds(pool);
  if (list.some((x) => x.ref === h.ref)) return;
  await kv().set(poolKey(pool), [...list, h]);
}
export async function releaseSpot(pool: string, ref: string) {
  await kv().set(poolKey(pool), (await spotHolds(pool)).filter((x) => x.ref !== ref));
}

import "server-only";
import { cookies } from "next/headers";
import { kv } from "./kv";
import { newId, sign, verify } from "./crypto";
import { listEvents } from "./events";
import { eventOpen, type EventOffer } from "./event-def";

/**
 * Reset Circle members: free sign-ups who get event updates, the Reset Circle calendar, and member tools.
 * Members open their page from a private link (no password). The link sets a cookie so they stay signed in.
 */
export interface CircleMember { id: string; name: string; email: string; phone: string; joinedAt: string }

const KEY = "bb:circle:members";
const COOKIE = "bb_circle";
const LINK_AGE = 5 * 365 * 24 * 3600;
const COOKIE_AGE = 365 * 24 * 3600;

const rawMembers = async () => Object.values(await kv().hgetall<CircleMember>(KEY)).sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
export async function listMembers(): Promise<CircleMember[]> {
  await backfillTicketHolders();
  return rawMembers();
}

/** One time: everyone who already had a seat (paid, complimentary, or Zelle) joins the circle quietly, with no email */
let backfilling = false;
async function backfillTicketHolders(skip: Set<string> = new Set()) {
  if (backfilling || (await kv().get("bb:circle:mig:tickets1"))) return;
  backfilling = true;
  try {
    const { eventSummaries } = await import("./ledger");
    const have = new Set(Object.values(await kv().hgetall<CircleMember>(KEY)).map((m) => m.email.toLowerCase()));
    for (const s of await eventSummaries()) {
      for (const g of s.guests.filter((x) => x.status !== "unpaid" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email || ""))) {
        if (have.has(g.email.toLowerCase()) || skip.has(g.email.toLowerCase())) continue;
        const m: CircleMember = { id: newId(), name: g.name, email: g.email.trim(), phone: g.phone || "", joinedAt: new Date().toISOString() };
        await kv().hset(KEY, m.id, m); have.add(m.email.toLowerCase());
      }
    }
    await kv().set("bb:circle:mig:tickets1", true);
  } finally { backfilling = false; }
}
export async function findMember(email: string) {
  const e = email.trim().toLowerCase();
  return (await rawMembers()).find((m) => m.email.toLowerCase() === e) ?? null;
}
/** Adds someone, or returns them if they already joined (filling in a missing phone number) */
export async function addMember(name: string, email: string, phone: string): Promise<{ member: CircleMember; isNew: boolean }> {
  const found = await findMember(email);
  if (found) {
    if (!found.phone && phone) { found.phone = phone; await kv().hset(KEY, found.id, found); }
    return { member: found, isNew: false };
  }
  const member: CircleMember = { id: newId(), name, email: email.trim(), phone, joinedAt: new Date().toISOString() };
  await kv().hset(KEY, member.id, member);
  return { member, isNew: true };
}

export const memberLinkToken = (id: string) => sign(`circle:${id}`, LINK_AGE);
function readToken(t: string | undefined | null): string | null {
  const v = verify(t ?? undefined);
  return v?.startsWith("circle:") ? v.slice(7) : null;
}
export async function memberFromToken(t: string | null) {
  const id = readToken(t);
  return id ? (await kv().hget<CircleMember>(KEY, id)) ?? null : null;
}
export async function startMemberSession(id: string) {
  (await cookies()).set(COOKIE, sign(`circle:${id}`, COOKIE_AGE), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: COOKIE_AGE });
}
export async function currentMember() {
  return memberFromToken((await cookies()).get(COOKIE)?.value ?? null);
}

/* ---------- Gatherings and their dates ---------- */
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const to24 = (h: string, m: string | undefined, ap: string) => {
  let hh = Number(h) % 12; if (ap.toUpperCase() === "PM") hh += 12;
  return `${String(hh).padStart(2, "0")}:${m ?? "00"}`;
};
/** Reads "Saturday, January 16, 2027 · 11:00 AM to 2:00 PM · Peace on the Pond" into a date, times, and place */
export function parseWhen(details = ""): { date: string; start: string; end: string; location: string } | null {
  const d = details.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})/i);
  if (!d) return null;
  const date = `${d[3]}-${String(MONTHS.indexOf(d[1].toLowerCase()) + 1).padStart(2, "0")}-${d[2].padStart(2, "0")}`;
  const t = details.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  const parts = details.split("·").map((x) => x.trim()).filter(Boolean);
  const location = parts.length > 1 && !/\d\s*(AM|PM)|\d{4}/i.test(parts[parts.length - 1]) ? parts[parts.length - 1] : "";
  return { date, start: t ? to24(t[1], t[2], t[3]) : "", end: t ? to24(t[4], t[5], t[6]) : "", location };
}

/** Public gatherings that are open for registration, soonest first */
export async function circleEvents(): Promise<(EventOffer & { when: ReturnType<typeof parseWhen> })[]> {
  return (await listEvents())
    .filter((e) => e.open && eventOpen(e))
    .map((e) => ({ ...e, when: parseWhen(e.details) }))
    .sort((a, b) => (a.when?.date ?? a.endsAt).localeCompare(b.when?.date ?? b.endsAt));
}

/** Everyone with a ticket is in the circle. Adds them (and a gift recipient with an email) and sends the welcome once. */
export async function joinFromTicket(people: { name: string; email: string }[]) {
  const { sendMemberLink } = await import("./circle-email");
  // The one-time catch-up skips these people, so a brand-new ticket holder still gets their welcome
  await backfillTicketHolders(new Set(people.map((p) => (p.email || "").toLowerCase())));
  for (const p of people) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email || "")) continue;
    const { member, isNew } = await addMember(p.name || p.email.split("@")[0], p.email, "");
    if (isNew) await sendMemberLink(member, true).catch(() => null);
  }
}

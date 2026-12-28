import { getClient, saveClient } from "@/lib/data";
import { nowET } from "@/lib/booking";
import { newId } from "@/lib/crypto";
import { error, json, requireAdmin } from "@/lib/http";
import { listNotices, saveNotices } from "@/lib/paynotices";
import { ensureAgreement } from "@/lib/agreements";
import { emailReceipt } from "@/lib/receipts";

// Confirm that a reported Zelle payment arrived (it is then recorded as paid), or dismiss it
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const c = await getClient(id);
  if (!c) return error("Not found.", 404);
  const b = await req.json().catch(() => ({}));
  const list = await listNotices(id);
  const n = list.find((x) => x.id === String(b.noticeId));
  if (!n || n.status !== "pending") return error("That notice was already handled.", 404);
  if (b.action === "dismiss") {
    n.status = "dismissed";
    // A dismissed Zelle payment gives back any limited spot it was holding
    const { listEvents, releaseSpot } = await import("@/lib/events");
    const pools = new Set((await listEvents()).flatMap((e) => e.tiers.filter((t) => t.spots && t.pool).map((t) => `${t.pool}|${t.id}`)));
    for (const x of pools) { const [pool, tierId] = x.split("|"); await releaseSpot(pool, `zelle:${id}:${tierId}`); }
  }
  else if (b.action === "confirm") {
    // You can correct the amount if what arrived was different from what they reported
    const got = b.amount === undefined || b.amount === "" ? n.amount : Math.round((Number(b.amount) || 0) * 100) / 100;
    if (got <= 0) return error("Enter the amount that arrived.");
    const addOn = got === n.amount ? n.addOnTotal : 0;
    const date = nowET().date;
    const pkgId = newId();
    if (!c.email && n.email) c.email = n.email;
    if (got - addOn > 0) c.payments.push({ id: pkgId, kind: "package", amount: Math.round((got - addOn) * 100) / 100, description: `${n.label} (Zelle from ${n.name})`, date, method: "Zelle", ...(n.event ? { event: n.event } : {}), ...(n.gift ? { gift: n.gift } : {}) });
    const addId = newId();
    if (addOn > 0) {
      c.payments.push({ id: addId, kind: "addon", amount: addOn, description: `Add-ons (Zelle from ${n.name})`, date, method: "Zelle" });
      c.requests.push({ id: newId(), addOnIds: n.addOnIds, note: `Paid $${addOn.toFixed(2)} for these add-ons by Zelle.`, date: new Date().toISOString(), status: "new" });
    }
    const becameActive = c.status === "draft" || c.status === "consult" || c.status === "sent";
    if (becameActive) c.status = "active";
    // A confirmed event seat brings the event's books with it
    if (n.event) {
      const { getEvent } = await import("@/lib/events");
      const { addEventBooks } = await import("@/lib/event-def");
      const ev = await getEvent(n.event.slug);
      if (ev) { addEventBooks(c, ev); const { grantEventLibrary } = await import("@/lib/event-library"); await grantEventLibrary(c.id, ev); }
    }
    await saveClient(c);
    if (n.event) { const { joinFromTicket } = await import("@/lib/circle"); await joinFromTicket([{ name: n.name || c.name, email: c.email }]).catch(() => null); }
    if (becameActive) await ensureAgreement(c, `${c.name} made their first payment.`);
    n.status = "confirmed"; n.amount = got;
    await saveNotices(id, list);
    const receiptId = got - addOn > 0 ? pkgId : addId;
    const sent = b.receipt === false ? false : await emailReceipt(c, receiptId, n.email);
    return json({ ok: true, receipt: sent });
  } else return error("Bad request.");
  await saveNotices(id, list);
  return json({ ok: true });
}

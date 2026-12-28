import { notifyAdmin } from "@/lib/notify";
import "server-only";
import Stripe from "stripe";
import { getClient, round2, saveClient } from "./data";
import { ensureAgreement } from "./agreements";
import { newId } from "./crypto";
import { recordEnrollmentPayment } from "./enroll";

export function stripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  return key ? new Stripe(key) : null;
}

/** Save a completed Checkout Session onto the client's record (safe to call more than once) */
export async function recordCheckoutSession(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.payment_status !== "paid") return false;
  if (session.metadata?.kind === "course" && session.metadata.enrollmentId) {
    const e = await recordEnrollmentPayment(
      session.metadata.enrollmentId,
      round2((session.amount_total ?? 0) / 100),
      session.id,
      session.metadata.note || "Course payment"
    );
    return !!e;
  }
  if (session.metadata?.kind === "shop" && session.metadata.orderId) {
    const { fulfill, getOrder } = await import("./shop");
    const o = await getOrder(session.metadata.orderId);
    if (o) await fulfill(o, session.id);
    return !!o;
  }
  const clientId = session.metadata?.clientId;
  if (!clientId) return false;
  if (session.metadata?.kind === "event" && session.metadata.pool) {
    const { takeSpot } = await import("./events");
    await takeSpot(session.metadata.pool, { ref: session.id, clientId, at: new Date().toISOString(), event: session.metadata.slug || "" });
  }
  const client = await getClient(clientId);
  if (!client) return false;
  if (client.payments.some((p) => p.stripeSessionId === session.id)) return true;

  const total = round2((session.amount_total ?? 0) / 100);
  const addOnTotal = round2(Number(session.metadata?.addOnTotal || 0));
  const packageAmount = round2(Number(session.metadata?.packageAmount || 0));
  const addOnIds = (session.metadata?.addOnIds || "").split(",").filter(Boolean);
  const date = new Date((session.created ?? Date.now() / 1000) * 1000).toISOString();
  const payer = session.metadata?.payerName ? ` (paid by ${session.metadata.payerName})` : "";

  if (packageAmount > 0) {
    client.payments.push({
      id: newId(),
      kind: "package",
      amount: packageAmount,
      description: (session.metadata?.optionLabel || "Payment toward package") + payer,
      date,
      method: "Stripe",
      stripeSessionId: session.id,
      ...(session.metadata?.kind === "event" && session.metadata.slug ? { event: { slug: session.metadata.slug, tierId: session.metadata.tierId || "" } } : {}),
      ...(session.metadata?.giftFor ? { gift: { to: session.metadata.giftFor, email: session.metadata.giftEmail || "", note: session.metadata.giftNote || "" } } : {}),
    });
  }
  if (addOnTotal > 0) {
    client.payments.push({
      id: newId(),
      kind: "addon",
      amount: addOnTotal,
      description: "Add-ons" + payer,
      date,
      method: "Stripe",
      stripeSessionId: session.id,
    });
    client.requests.push({
      id: newId(),
      addOnIds,
      note: `Paid $${addOnTotal.toFixed(2)} for these add-ons through Stripe.`,
      date,
      status: "new",
    });
  }
  if (packageAmount <= 0 && addOnTotal <= 0 && total > 0) {
    client.payments.push({ id: newId(), kind: "package", amount: total, description: "Stripe payment" + payer, date, method: "Stripe", stripeSessionId: session.id });
  }
  const becameActive = client.status === "draft" || client.status === "consult" || client.status === "sent";
  if (becameActive) client.status = "active";
  // A paid event seat brings the event's books with it
  if (session.metadata?.kind === "event" && session.metadata.slug) {
    const { getEvent } = await import("./events");
    const { addEventBooks } = await import("./event-def");
    const ev = await getEvent(session.metadata.slug);
    if (ev) { addEventBooks(client, ev); const { grantEventLibrary } = await import("./event-library"); await grantEventLibrary(client.id, ev); }
  }
  await saveClient(client);
  // Every ticket holder joins the Reset Circle (and a gift recipient, when the buyer gave their email)
  if (session.metadata?.kind === "event") {
    const { joinFromTicket } = await import("./circle");
    await joinFromTicket([{ name: session.metadata.payerName || client.contactName || client.name, email: client.email }, ...(session.metadata.giftEmail ? [{ name: session.metadata.giftFor || "", email: session.metadata.giftEmail }] : [])]).catch(() => null);
  }
  if (becameActive && session.metadata?.noAgreement !== "1") await ensureAgreement(client, `${client.name} made their first payment.`);
  await notifyAdmin(`${client.name} paid $${total.toFixed(2)}`, [`${client.name} paid $${total.toFixed(2)} by card${payer}.`, session.metadata?.optionLabel || "", session.metadata?.giftFor ? `GIFT: this seat is for ${session.metadata.giftFor}${session.metadata.giftEmail ? ` (${session.metadata.giftEmail})` : " (no email given, send details to the buyer)"}.` : ""], `/admin/clients/${client.id}`);
  return true;
}

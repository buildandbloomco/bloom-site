import "server-only";
import { createHash } from "crypto";
import { kv } from "./kv";

/** A document a client reads and signs in their portal by typing their name */
export interface Agreement {
  id: string;
  title: string;
  body: string;
  status: "draft" | "sent" | "signed";
  /** Card payments in the portal are blocked until this is signed */
  requiredToPay: boolean;
  createdAt: string;
  sentAt: string | null;
  signedAt: string | null;
  signedName: string;
  signedTitle: string;
  signedIp: string;
  /** Fingerprint of the exact text that was signed */
  signedHash: string;
  /** Written from your template (not typed by hand) */
  auto?: boolean;
  /** You changed the wording yourself, so it is no longer rewritten automatically */
  customized?: boolean;
  /** Fingerprint of the client details it was written from: name, services, and pricing */
  source?: string;
  /** When it was last rewritten to match the client page */
  updatedAt?: string;
}

const KEY = "bb:agreements";
export async function listAgreements(clientId: string): Promise<Agreement[]> {
  return (await kv().hget<Agreement[]>(KEY, clientId)) ?? [];
}
export async function saveAgreements(clientId: string, list: Agreement[]) {
  await kv().hset(KEY, clientId, list);
}
export const fingerprint = (a: Pick<Agreement, "title" | "body">) => createHash("sha256").update(`${a.title}\n\n${a.body}`).digest("hex");
export const needsSignature = (list: Agreement[]) => list.filter((a) => a.status === "sent");
export const blocksPayment = (list: Agreement[]) => list.some((a) => a.status === "sent" && a.requiredToPay);

import { newId } from "./crypto";
import { getCatalog, getSettings } from "./data";
import { getPlan } from "./workspace";
import { notifyAdmin } from "./notify";
import { money } from "./format";
import type { Client } from "./types";
import { buildContract, DEFAULT_CONTRACT_SETTINGS, EVENT_TEMPLATE, type ContractSettings } from "./contract-def";
import { getEventPlan } from "./eventplans";

const SETTINGS_KEY = "bb:contracts";
export async function getContractSettings(): Promise<ContractSettings> {
  return { ...DEFAULT_CONTRACT_SETTINGS, ...((await kv().get<Partial<ContractSettings>>(SETTINGS_KEY)) ?? {}) };
}
export async function saveContractSettings(c: ContractSettings) { await kv().set(SETTINGS_KEY, c); }

/** A fingerprint of everything on the client page that the agreement is written from */
export function agreementSource(client: Client, planEnabled: boolean): string {
  const p = client.package, i = client.investment;
  return createHash("sha256").update(JSON.stringify([client.name, p.serviceIds, p.customItems, p.format, p.duration, i.total, i.retainer, i.lineItems, client.billing ?? "standard", planEnabled, ...(i.schedule?.length ? [i.schedule] : [])])).digest("hex").slice(0, 24);
}
const isAuto = (a: Agreement) => a.auto ?? (a.title === "Client Services Agreement" || a.title === "Event Services Agreement");

/**
 * Keep unsigned agreements in step with the client page. Call after anything changes a client's services or pricing.
 * Signed agreements are never touched, and neither is one whose wording you edited by hand.
 */
export async function syncAgreement(client: Client): Promise<number> {
  try {
    const list = await listAgreements(client.id);
    if (!list.some((a) => a.status !== "signed")) return 0;
    const cur = agreementSource(client, !!(await getPlan(client.id)).enabled);
    let n = 0;
    for (const a of list) {
      if (a.status === "signed" || !isAuto(a) || a.customized || a.source === cur) continue;
      const fresh = await draftAgreement(client);
      a.body = fresh.body; a.source = cur; a.auto = true; a.updatedAt = new Date().toISOString();
      n++;
    }
    if (n) await saveAgreements(client.id, list);
    return n;
  } catch {
    return 0;
  }
}
/** True when the client's services or pricing have changed since their latest signed agreement */
export async function signedIsStale(client: Client, list: Agreement[]): Promise<boolean> {
  const signed = list.filter((a) => a.status === "signed" && a.source).sort((a, b) => (b.signedAt ?? "").localeCompare(a.signedAt ?? ""))[0];
  if (!signed || list.some((a) => a.status !== "signed")) return false; // a new one is already in progress
  return signed.source !== agreementSource(client, !!(await getPlan(client.id)).enabled);
}

/** Write this client's agreement from your template, their package, and their pricing */
export async function draftAgreement(client: Client, cs?: ContractSettings): Promise<Agreement> {
  const [settings, catalog, plan, conf, ev] = await Promise.all([getSettings(), getCatalog(), getPlan(client.id), cs ?? getContractSettings(), getEventPlan(client.id)]);
  // Event clients (an event suite, or any event service) get the Event Services Agreement
  const isEvent = ev.enabled || client.package.serviceIds.some((id) => id.startsWith("evt-") || id === "events" || id === "addon-dayof");
  const names = client.package.serviceIds.map((id) => catalog.services.find((s) => s.id === id)?.name).filter((n): n is string => !!n);
  const scope = [...names, ...client.package.customItems.map((i) => (i.detail ? `${i.title}: ${i.detail}` : i.title))];
  if (!scope.length) scope.push(plan.enabled ? "Strategy sessions and related support, as outlined in your client portal" : "Consulting services as described in your client portal");
  const extras = [client.package.format && `Format: ${client.package.format}`, client.package.duration && `Length of engagement: ${client.package.duration}`].filter(Boolean) as string[];
  const inv = client.investment;
  let fees: string;
  if (client.billing === "none") fees = "Fees for these services are billed as we have already agreed between us. This Agreement does not change that arrangement.";
  else if (inv.total > 0) {
    const lines = inv.lineItems.length > 1 ? inv.lineItems.map((l) => `- ${l.label}: ${l.amount < 0 ? `-${money(-l.amount)}` : money(l.amount)}`).join("\n") + "\n\n" : "";
    const payPlan = inv.schedule ?? [];
    const due = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
    fees = payPlan.length
      ? `${lines}The total fee for these services is ${money(inv.total)}, paid on this payment plan:\n\n${payPlan.map((x, k) => `- ${x.label}: ${money(x.amount)}${x.due ? `, due ${due(x.due)}` : ""}${k === 0 ? " (retainer, due before work begins)" : ""}`).join("\n")}\n\nThe retainer is non-refundable. You may pay the remaining balance early at any time.`
      : `${lines}The total fee for these services is ${money(inv.total)}.${inv.retainer > 0 ? ` A retainer of ${money(inv.retainer)} is due before work begins.` : ""} ${inv.retainer > 0 && inv.retainer < inv.total ? "The remaining balance is" : "Payment is"} due as shown in your client portal.`;
    if (!isEvent && settings.zelle) fees += ` Payments may be made by card through your client portal or by Zelle to ${settings.zelle}${settings.zelleName ? ` (${settings.zelleName})` : ""}.`;
  } else fees = "Your fees are the amounts shown in the proposal in your client portal.";
  const date = new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" });
  let event: { what: string; balanceDue: string; payment: string; paymentTerms: string; cancelTerms: string } | undefined;
  const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  if (isEvent) {
    const d = ev.details;
    const kind = (d.type || "event").toLowerCase();
    const when = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? longDate(d.date) : "";
    const what = `your ${kind === "other" ? "event" : kind}${when ? ` on ${when}` : ""}${d.venue ? ` at ${d.venue}` : ""}`;
    let balanceDue = "no later than 30 days before the Event";
    if (when) {
      const due = new Date(`${d.date}T12:00:00Z`); due.setUTCDate(due.getUTCDate() - 30);
      balanceDue = `no later than ${longDate(due.toISOString().slice(0, 10))}, 30 days before the Event`;
    }
    // A payment plan on the proposal sets its own balance date
    const lastPay = (inv.schedule?.length ?? 0) > 1 ? inv.schedule![inv.schedule!.length - 1] : null;
    if (lastPay?.due && /^\d{4}-\d{2}-\d{2}$/.test(lastPay.due)) balanceDue = `no later than ${longDate(lastPay.due)}`;
    const payment = settings.zelle ? `Send Zelle payments to ${settings.zelle}${settings.zelleName ? ` (${settings.zelleName})` : ""}, with your name in the memo.` : "We will share our Zelle details in your client portal.";
    const inFull = !(inv.retainer > 0 && inv.retainer < inv.total); // no retainer set = full fee due when they sign
    const paymentTerms = inFull
      ? "Your fee is due in full now, when you sign this Agreement. Your payment reserves your date and lets us begin designing and purchasing right away."
      : `Your retainer reserves your date and begins the design work. The retainer is non-refundable, because we turn away other work to hold your date. The remaining balance is due ${balanceDue}, so that decor can be ordered, received, and prepared in time.`;
    const cancelTerms = inFull
      ? "If you cancel, the design, sourcing, and project management fee is non-refundable, because we turn away other work to hold your date, and amounts already spent from your decor budget are non-refundable, though anything already purchased is yours to keep. The rest of what you paid is refunded."
      : "If you cancel, the retainer is non-refundable, and amounts already spent from your decor budget are non-refundable, though anything already purchased is yours to keep.";
    event = { what, balanceDue, payment, paymentTerms, cancelTerms };
  }
  if (event && inv.total > 0 && client.billing !== "none") {
    const lines = inv.lineItems.length > 1 ? inv.lineItems.map((l) => `- ${l.label}: ${l.amount < 0 ? `-${money(-l.amount)}` : money(l.amount)}`).join("\n") + "\n\n" : "";
    const dep = inv.retainer > 0 && inv.retainer < inv.total ? inv.retainer : 0;
    fees = `${lines}The total fee for these services is ${money(inv.total)}.${dep ? ` A retainer of ${money(dep)} is due now, and the remaining ${money(inv.total - dep)} is due ${event.balanceDue}, as set out below.` : " The full fee is due now, as set out below."}`;
  }
  const template = isEvent ? (conf.eventTemplate?.trim() || EVENT_TEMPLATE) : conf.template;
  const body = buildContract(template, { brand: settings.brandName, client: client.name, date, state: conf.state, scope: [...scope, ...extras], fees, serviceIds: client.package.serviceIds, hasPlan: !!plan.enabled, event });
  return { id: newId(), title: isEvent ? "Event Services Agreement" : "Client Services Agreement", body, status: "draft", requiredToPay: client.billing === "none" ? false : conf.requiredToPay, createdAt: new Date().toISOString(), sentAt: null, signedAt: null, signedName: "", signedTitle: "", signedIp: "", signedHash: "", auto: true, source: agreementSource(client, !!plan.enabled) };
}

/**
 * Called whenever a client becomes active. If they have no agreement yet, one is written for them
 * and (depending on your setting) sent to their portal. Never throws, so it cannot block the thing that triggered it.
 */
export async function ensureAgreement(client: Client, reason: string) {
  try {
    if (client.status !== "active") return;
    const conf = await getContractSettings();
    if (conf.mode === "off") return;
    const list = await listAgreements(client.id);
    if (list.length) return; // they already have one, in any state
    const a = await draftAgreement(client, conf);
    if (conf.mode === "send") { a.status = "sent"; a.sentAt = new Date().toISOString(); }
    await saveAgreements(client.id, [a]);
    await notifyAdmin(conf.mode === "send" ? `Agreement sent to ${client.name}` : `Agreement drafted for ${client.name}`,
      [`${reason} An agreement was written from your template and ${conf.mode === "send" ? "placed in their portal to sign" : "saved as a draft for you to review and send"}.`], `/admin/clients/${client.id}/agreements`);
  } catch {
    /* the agreement can always be created by hand from the client's Agreements page */
  }
}

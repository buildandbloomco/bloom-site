import "server-only";
import type { Client, Payment } from "./types";
import { getSettings } from "./data";
import { siteOrigin } from "./http";
import { emailReady, sendEmail } from "./invite";
import { renderEmail } from "./email-template";
import { emailBrand } from "./email";
import { getEventPlan } from "./eventplans";
import { money, shortDate } from "./format";

export interface Receipt {
  number: string;
  payment: Payment;
  /** Who it is for, e.g. "Lyndzi & Noah" */
  billedTo: string;
  contact: string;
  /** The event or package it applies to */
  forWhat: string;
  paidToDate: number;
  total: number;
  balance: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
export const receiptNumber = (p: Pick<Payment, "id" | "date">) => `BB-${p.date.replace(/-/g, "").slice(2)}-${p.id.slice(-4).toUpperCase()}`;

/** One receipt, with the balance as it stood right after that payment */
export async function receiptFor(c: Client, paymentId: string): Promise<Receipt | null> {
  const i = c.payments.findIndex((p) => p.id === paymentId);
  if (i === -1) return null;
  const payment = c.payments[i];
  const plan = await getEventPlan(c.id);
  const upTo = c.payments.filter((p, j) => p.kind !== "addon" && (p.date < payment.date || (p.date === payment.date && j <= i)));
  const paidToDate = r2(upTo.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const total = c.investment.total || 0;
  return {
    number: receiptNumber(payment), payment, billedTo: c.name, contact: c.contactName,
    forWhat: plan.enabled ? [plan.details.title || c.name, plan.details.date ? `${plan.details.type || "Event"} on ${shortDate(plan.details.date)}` : ""].filter(Boolean).join(", ") : c.package.title || "Our work together",
    paidToDate, total, balance: Math.max(0, r2(total - paidToDate)),
  };
}

/** Email a receipt. Quietly does nothing until email is set up or when there is no address. Never blocks what triggered it. */
export async function emailReceipt(c: Client, paymentId: string, to?: string): Promise<boolean> {
  try {
    const address = (to || c.email || "").trim();
    if (!emailReady() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return false;
    const r = await receiptFor(c, paymentId);
    if (!r) return false;
    const [s, origin] = await Promise.all([getSettings(), siteOrigin()]);
    const first = (c.contactName || c.name).split(" ")[0];
    const { html, text } = renderEmail(await emailBrand(origin), {
      preheader: `${money(r.payment.amount)} received. Thank you!`,
      eyebrow: `Receipt ${r.number}`,
      heading: `Thank you, ${first}`,
      body: `We received your payment of **${money(r.payment.amount)}**. Here are the details for your records.`,
      list: [
        `Receipt: ${r.number}`,
        `Date: ${shortDate(r.payment.date)}`,
        `For: ${r.payment.description}`,
        `Paid by: ${r.payment.method}`,
        ...(r.payment.kind !== "addon" && r.total > 0 ? [`Paid to date: ${money(r.paidToDate)} of ${money(r.total)}`, `Remaining balance: ${money(r.balance)}`] : []),
      ],
      buttons: [{ label: "View or print your receipt", url: `/p/${c.slug}/receipts/${r.payment.id}` }],
      note: "You can find every receipt in your portal at any time.",
      signoff: s.brandName,
    });
    const out = await sendEmail({ to: [address], subject: `Your receipt from ${s.brandName}: ${money(r.payment.amount)}`, text, html, replyTo: s.email || undefined });
    return out.ok;
  } catch {
    return false;
  }
}

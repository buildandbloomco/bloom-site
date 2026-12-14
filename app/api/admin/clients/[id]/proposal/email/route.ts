import { getClient, getSettings } from "@/lib/data";
import { error, json, requireAdmin, siteOrigin } from "@/lib/http";
import { getProposal, saveProposal } from "@/lib/proposals";
import { optionTotal } from "@/lib/proposal-def";
import { sendEmail } from "@/lib/invite";
import { renderEmail } from "@/lib/email-template";
import { emailBrand } from "@/lib/email";
import { decryptCode } from "@/lib/crypto";
import { money } from "@/lib/format";
import { getEventPlan } from "@/lib/eventplans";

const isEmail = (v: string) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(v);

// Email the client that their proposal is ready, with a link and their portal code. preview: true returns the email without sending.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const client = await getClient(id);
  if (!client) return error("Not found.", 404);
  const p = await getProposal(id);
  if (!p || p.status === "draft") return error("Send the proposal to their portal first, then email it.");
  if (p.status === "accepted") return error("This proposal is already accepted.");
  const b = await req.json().catch(() => ({}));
  const to = [...new Set([client.email || "", ...String(b.extra || "").split(/[,\s]+/)].map((x) => x.trim().toLowerCase()).filter(isEmail))].slice(0, 10);
  if (!to.length && !b.preview) return error("Add the client's email on their client page, or type an address.");
  const [settings, origin, ev] = await Promise.all([getSettings(), siteOrigin(), getEventPlan(id)]);
  const code = client.codeEnc ? decryptCode(client.codeEnc) : "";
  const first = (client.contactName || "").split(" ")[0] || "there";
  const link = `${origin}/p/${client.slug}/proposal`;
  const many = p.options.length > 1;
  const rec = p.options.find((o) => o.recommended) ?? p.options[0];
  const prices = client.billing === "none" ? "" : many
    ? p.options.map((o) => `${o.name}${o.badge ? ` (${o.badge.toLowerCase()})` : ""}: ${money(optionTotal(o))}`).join("\n")
    : `${rec.name}: ${money(optionTotal(rec))}`;
  const expires = p.expires ? new Date(`${p.expires}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
  const note = String(b.note || "").trim().slice(0, 2000);
  const body = [
    `Hi ${first},`,
    note || (ev.enabled ? "Your proposal is ready. It brings together everything we talked about, and you can review it and accept it right in your portal." : "Your proposal is ready. You can review it and accept it right in your portal."),
    prices ? `**${many ? "Your options" : "Your package"}**\n${prices}` : "",
    ev.enabled && client.billing !== "none" ? (rec.retainer > 0 && rec.retainer < optionTotal(rec) ? `A ${money(rec.retainer)} retainer reserves your date when you accept, and the balance is due closer to your event.` : "Your fee is due in full when you accept.") + " You will sign your agreement and send your payment by Zelle, which has no processing fees, so every dollar goes toward your design budget." : "",
    expires ? `This proposal is good through **${expires}**.` : "",
    code ? `**Your portal code: ${code}**\nTap View your proposal below and enter it to open your portal.` : "",
  ].filter(Boolean).join("\n\n");
  const { html, text } = renderEmail(await emailBrand(origin), {
    eyebrow: "Your proposal",
    heading: ev.enabled && ev.details.title ? `${ev.details.title}, your proposal is ready` : "Your proposal is ready",
    body,
    buttons: [{ label: "View your proposal", url: link }],
    note: "Questions? Just reply to this email.",
    signoff: `With care,\n${settings.brandName}`,
  });
  const auto = ev.enabled && ev.details.title ? `Your proposal is ready, ${ev.details.title}` : `Your proposal from ${settings.brandName}`;
  const subject = String(b.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200) || auto;
  if (b.preview) return json({ subject: auto, to, html, from: process.env.EMAIL_FROM || settings.brandName });
  const sent = await sendEmail({ to, subject, text, html, replyTo: settings.email || undefined });
  if (!sent.ok) return error(sent.error || "Could not send.", 503);
  p.emailedAt = new Date().toISOString(); p.emailedTo = to.join(", ");
  await saveProposal(id, p);
  return json(p);
}

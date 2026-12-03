import { getAppointment, saveAppointment } from "@/lib/courses";
import { getClient, getSettings } from "@/lib/data";
import { error, json, requireAdmin, siteOrigin } from "@/lib/http";
import { fromAddress, inviteIcs, sendEmail, whenText } from "@/lib/invite";
import { renderEmail } from "@/lib/email-template";
import { emailBrand } from "@/lib/email";
import { decryptCode } from "@/lib/crypto";

const isEmail = (v: string) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(v);
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// Email the client a real calendar invitation for a consult on their client page
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const a = await getAppointment(id);
  if (!a) return error("Not found.", 404);
  if (!a.date || !a.start) return error("Set the date and start time first.");
  const client = a.clientId ? await getClient(a.clientId) : null;
  const b = await req.json().catch(() => ({}));
  const to = [...new Set([client?.email || "", a.guestEmail || "", ...String(b.extra || "").split(/[,\s]+/)].map((x) => x.trim().toLowerCase()).filter(isEmail))].slice(0, 10);
  if (!to.length && !b.preview) return error("Add the client's email on this page first, or type an address.");
  const [settings, origin] = await Promise.all([getSettings(), siteOrigin()]);
  const minutes = a.end && mins(a.end) > mins(a.start) ? mins(a.end) - mins(a.start) : 60;
  const when = whenText(a.date, a.start, minutes);
  const first = (client?.contactName || a.guestName || "").split(" ")[0] || "there";
  const note = String(b.note || "").trim().slice(0, 1500);
  // Only call it an update when the time actually changed since the last invite
  const updated = !!a.invitedAt && !!a.invitedFor && a.invitedFor !== `${a.date} ${a.start}`;
  const seq = (a.inviteSeq ?? 0) + (a.invitedAt ? 1 : 0);
  const portal = client ? `${origin}/portal` : "";
  const code = client?.codeEnc && client.status !== "archived" ? decryptCode(client.codeEnc) : "";
  const { html, text } = renderEmail(await emailBrand(origin), {
    eyebrow: updated ? "Updated time" : "You're on the calendar",
    heading: a.title || "Consultation",
    body: [`Hi ${first},`, `Our ${(a.title || "consultation").toLowerCase()} is **${when}**.`, a.link ? "We'll meet on Zoom. The link is below and in the calendar invite." : a.location ? `**Where:** ${a.location}` : "", a.notes && b.includeNotes ? a.notes : "", note, code ? `**Your portal code: ${code}**\nTap Open your portal below and enter it to see our call and anything I share with you.` : ""].filter(Boolean).join("\n\n"),
    buttons: [...(a.link ? [{ label: "Join the call", url: a.link }] : []), ...(portal ? [{ label: "Open your portal", url: portal }] : [])],
    note: "The calendar invite is attached. Reply to this email if you need a different time.",
    signoff: `Talk soon,\n${settings.brandName}`,
  });
  const ics = inviteIcs({
    uid: `ap-${a.id}`, title: `${a.title || "Consultation"} with ${settings.brandName}`, date: a.date, start: a.start, minutes, link: a.link, sequence: seq,
    description: [a.link ? `Join the call: ${a.link}` : a.location, portal ? `Your portal: ${portal}` : ""].filter(Boolean).join("\n"),
    organizer: { name: settings.brandName, email: settings.email || fromAddress() }, attendees: to,
  });
  const auto = `${updated ? "Updated: " : ""}${a.title || "Consultation"}, ${when}`;
  // A subject you typed in the preview wins; otherwise the automatic one
  const subject = String(b.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200) || auto;
  // Preview: show exactly what will go out, without sending
  if (b.preview) return json({ subject, auto, to, html, from: process.env.EMAIL_FROM || settings.brandName });
  const sent = await sendEmail({ to, subject, text, html, replyTo: settings.email || undefined, ics });
  if (!sent.ok) return error(sent.error || "Could not send.", 503);
  const next = { ...a, invitedAt: new Date().toISOString(), invitedTo: to.join(", "), inviteSeq: seq, invitedFor: `${a.date} ${a.start}` };
  await saveAppointment(next);
  return json(next);
}

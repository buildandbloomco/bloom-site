import { getAppointment, saveAppointment } from "@/lib/courses";
import { getClient, getSettings } from "@/lib/data";
import { error, json, requireAdmin, siteOrigin } from "@/lib/http";
import { fromAddress, inviteIcs, sendEmail } from "@/lib/invite";
import { consultEmail, consultRecipients, type ConsultEmailKind } from "@/lib/consult-email";

// Email the client a real calendar invitation for a consult on their client page.
// With preview: true, returns the email without sending. With reminder: "tomorrow" | "today", previews that reminder.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const a = await getAppointment(id);
  if (!a) return error("Not found.", 404);
  if (!a.date || !a.start) return error("Set the date and start time first.");
  const client = a.clientId ? await getClient(a.clientId) : null;
  const b = await req.json().catch(() => ({}));
  const reminder = b.reminder === "tomorrow" || b.reminder === "today" ? (b.reminder as ConsultEmailKind) : null;
  const to = consultRecipients(reminder ? a : { ...a, invitedTo: "" }, client, String(b.extra || ""));
  if (!to.length && !b.preview) return error("Add the client's email on this page first, or type an address.");
  const [settings, origin] = await Promise.all([getSettings(), siteOrigin()]);
  // Only call it an update when the time actually changed since the last invite
  const updated = !!a.invitedAt && !!a.invitedFor && a.invitedFor !== `${a.date} ${a.start}`;
  const kind: ConsultEmailKind = reminder ?? (updated ? "update" : "invite");
  const m = await consultEmail(kind, a, client, settings, origin, reminder ? "" : String(b.note || ""));
  const from = process.env.EMAIL_FROM || settings.brandName;
  // A subject you typed in the preview wins; otherwise the automatic one
  const subject = (!reminder && String(b.subject || "").replace(/[\r\n]+/g, " ").trim().slice(0, 200)) || m.subject;
  if (b.preview || reminder) return json({ subject: m.subject, to, html: m.html, from });
  const seq = (a.inviteSeq ?? 0) + (a.invitedAt ? 1 : 0);
  const ics = inviteIcs({
    uid: `ap-${a.id}`, title: `${a.title || "Consultation"} with ${settings.brandName}`, date: a.date, start: a.start, minutes: m.minutes, link: a.link, sequence: seq,
    description: [a.link ? `Join the call: ${a.link}` : a.location, m.portal ? `Your portal: ${m.portal}` : ""].filter(Boolean).join("\n"),
    organizer: { name: settings.brandName, email: settings.email || fromAddress() }, attendees: to,
  });
  const sent = await sendEmail({ to, subject, text: m.text, html: m.html, replyTo: settings.email || undefined, ics });
  if (!sent.ok) return error(sent.error || "Could not send.", 503);
  const next = { ...a, invitedAt: new Date().toISOString(), invitedTo: to.join(", "), inviteSeq: seq, invitedFor: `${a.date} ${a.start}` };
  await saveAppointment(next);
  return json(next);
}

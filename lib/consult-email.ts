import "server-only";
import type { Appointment } from "./course-types";
import type { Client, Settings } from "./types";
import { whenText } from "./invite";
import { renderEmail } from "./email-template";
import { emailBrand } from "./email";
import { decryptCode } from "./crypto";

export type ConsultEmailKind = "invite" | "update" | "tomorrow" | "today";

const isEmail = (v: string) => /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(v);
const mins = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const consultMinutes = (a: Appointment) => (a.start && a.end && mins(a.end) > mins(a.start) ? mins(a.end) - mins(a.start) : 60);

/** Who a consult email goes to: the client, the booker, anyone the invite went to, plus extras */
export function consultRecipients(a: Appointment, client: Client | null, extra = ""): string[] {
  return [...new Set([client?.email || "", a.guestEmail || "", ...(a.invitedTo || "").split(/[,\s]+/), ...extra.split(/[,\s]+/)].map((x) => x.trim().toLowerCase()).filter(isEmail))].slice(0, 10);
}

/** The invite, update, and reminder emails for a consult, all in one voice */
export async function consultEmail(kind: ConsultEmailKind, a: Appointment, client: Client | null, settings: Settings, origin: string, note = "") {
  const minutes = consultMinutes(a);
  const when = whenText(a.date, a.start, minutes);
  const title = a.title || "Consultation";
  const first = (client?.contactName || a.guestName || "").split(" ")[0] || "there";
  const portal = client ? `${origin}/portal` : "";
  const code = client?.codeEnc && client.status !== "archived" ? decryptCode(client.codeEnc) : "";
  const reminder = kind === "tomorrow" || kind === "today";
  const where = a.link ? (reminder ? "We'll meet on Zoom. Tap Join the call below when it's time." : "We'll meet on Zoom. The link is below and in the calendar invite.") : a.location ? `**Where:** ${a.location}` : "";
  const lead = {
    invite: `Our ${title.toLowerCase()} is **${when}**.`,
    update: `Our ${title.toLowerCase()} has a new time: **${when}**.`,
    tomorrow: `A quick reminder that our ${title.toLowerCase()} is tomorrow, **${when}**.`,
    today: `Looking forward to our ${title.toLowerCase()} today, **${when}**.`,
  }[kind];
  const { html, text } = renderEmail(await emailBrand(origin), {
    eyebrow: { invite: "You're on the calendar", update: "Updated time", tomorrow: "See you tomorrow", today: "Today" }[kind],
    heading: title,
    body: [`Hi ${first},`, lead, where, note.trim().slice(0, 1500),
      code ? `**Your portal code: ${code}**\nTap Open your portal below and enter it to see our call and anything I share with you.` : ""].filter(Boolean).join("\n\n"),
    buttons: [...(a.link ? [{ label: "Join the call", url: a.link }] : []), ...(portal ? [{ label: "Open your portal", url: portal }] : [])],
    note: reminder ? "Need a different time? Just reply to this email." : "The calendar invite is attached. Reply to this email if you need a different time.",
    signoff: `Talk soon,\n${settings.brandName}`,
  });
  const subject = {
    invite: `${title}, ${when}`,
    update: `Updated: ${title}, ${when}`,
    tomorrow: `Reminder: ${title} tomorrow, ${when}`,
    today: `Today: ${title}, ${when}`,
  }[kind];
  return { html, text, subject, when, minutes, portal };
}

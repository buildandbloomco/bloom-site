import "server-only";
import { emailBrand, sendMany, unsubToken } from "./email";
import { renderEmail } from "./email-template";
import { getSettings } from "./data";
import { firstName } from "./format";
import { memberLinkToken, type CircleMember } from "./circle";

/** The welcome email (or a fresh copy of the link) with the member's private page link */
export async function sendMemberLink(m: CircleMember, welcome: boolean) {
  const [brand, s] = await Promise.all([emailBrand(), getSettings()]);
  const url = `${brand.origin}/api/circle/enter?k=${encodeURIComponent(memberLinkToken(m.id))}`;
  const unsubscribeUrl = `${brand.origin}/unsubscribe?t=${encodeURIComponent(unsubToken(m.email))}`;
  const name = firstName(m.name) || "friend";
  const { html, text } = renderEmail(brand, {
    unsubscribeUrl,
    preheader: welcome ? "Your Reset Circle members page, calendar, and tools are ready." : "Here's your Reset Circle members link.",
    eyebrow: "The Reset Circle",
    heading: welcome ? `Welcome to the circle, ${name}` : `Here's your link, ${name}`,
    body: welcome
      ? "I'm so glad you're here. The Reset Circle is a community for people who carry a lot, with monthly gatherings and seasonal retreats to slow down, reconnect, and remember who you are.\n\nYour members page has the upcoming gatherings, a calendar you can add to your phone so new events show up on their own, and a few reset tools to use anytime.\n\nSave this email. The button below always takes you back to your page."
      : "Here's the link to your Reset Circle members page. It has the upcoming gatherings, the Reset Circle calendar, and your reset tools.",
    buttons: [{ label: "Open my members page", url }],
    signoff: "With love,\nJadon",
  });
  return sendMany([{ to: m.email, subject: welcome ? "Welcome to the Reset Circle" : "Your Reset Circle link", html, text, replyTo: s.email || undefined, unsubscribeUrl }]);
}

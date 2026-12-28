import { notifyAdmin } from "@/lib/notify";
import { rateLimit } from "@/lib/data";
import { listLeads, saveLead } from "@/lib/leads";
import { newId } from "@/lib/crypto";
import { clientIp, error, json } from "@/lib/http";
import { addMember, startMemberSession } from "@/lib/circle";
import { sendMemberLink } from "@/lib/circle-email";
import { resubscribe } from "@/lib/email";
import type { Lead } from "@/lib/types";

const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const CIRCLE_TAG = "Reset Circle: stay in the circle";

// Join the Reset Circle (free): a member page, the calendar, tools, and event updates. Also saved as a lead.
export async function POST(req: Request) {
  const ip = await clientIp();
  if (!(await rateLimit(`circle:${ip}`, 8, 60 * 60))) return error("Too many tries. Please try again later.", 429);
  const b = await req.json().catch(() => null);
  if (!b) return error("Bad request.");
  if (str(b.company_url)) return json({ ok: true }); // spam trap
  const name = str(b.name, 120);
  const email = str(b.email, 200);
  const phone = str(b.phone, 40);
  if (!name) return error("Please add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error("Please add a valid email address.");

  const { member, isNew } = await addMember(name, email, phone);
  await resubscribe(email); // joining means they want the emails, even if they once unsubscribed
  await startMemberSession(member.id);

  const now = new Date().toISOString();
  const existing = (await listLeads()).find((l) => l.email.toLowerCase() === email.toLowerCase());
  const lead: Lead = existing ?? {
    id: newId(), createdAt: now, status: "new", lane: "personal", name, email, phone,
    organization: "", role: "", website: "", interests: [], goals: "", challenges: "",
    budget: "", timeline: "", heardFrom: str(b.heardFrom, 200), assessment: null, notes: "", clientId: null,
  };
  if (!lead.interests.includes(CIRCLE_TAG)) lead.interests.push(CIRCLE_TAG);
  if (!lead.phone && phone) lead.phone = phone;
  await saveLead(lead);

  if (isNew) {
    await sendMemberLink(member, true).catch(() => null);
    await notifyAdmin(`New Reset Circle member: ${name}`, [`${name} (${email}) joined the Reset Circle.`], `/admin/leads/${lead.id}`);
  }
  return json({ ok: true, url: "/reset-circle/members" });
}

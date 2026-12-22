import { notifyAdmin } from "@/lib/notify";
import { rateLimit } from "@/lib/data";
import { listLeads, saveLead } from "@/lib/leads";
import { newId } from "@/lib/crypto";
import { clientIp, error, json } from "@/lib/http";
import type { Lead } from "@/lib/types";

const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const CIRCLE_TAG = "Reset Circle: stay in the circle";

// "Stay in the circle": someone wants to hear about the next Reset Circle gathering. They become a lead tagged Reset Circle.
export async function POST(req: Request) {
  const ip = await clientIp();
  if (!(await rateLimit(`circle:${ip}`, 8, 60 * 60))) return error("Too many tries. Please try again later.", 429);
  const b = await req.json().catch(() => null);
  if (!b) return error("Bad request.");
  if (str(b.company_url)) return json({ ok: true }); // spam trap
  const name = str(b.name, 120);
  const email = str(b.email, 200);
  if (!name) return error("Please add your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error("Please add a valid email address.");
  const now = new Date().toISOString();
  const existing = (await listLeads()).find((l) => l.email.toLowerCase() === email.toLowerCase());
  const lead: Lead = existing ?? {
    id: newId(), createdAt: now, status: "new", lane: "personal", name, email, phone: str(b.phone, 40),
    organization: "", role: "", website: "", interests: [], goals: "", challenges: "",
    budget: "", timeline: "", heardFrom: str(b.heardFrom, 200), assessment: null, notes: "", clientId: null,
  };
  const isNew = !lead.interests.includes(CIRCLE_TAG);
  if (isNew) lead.interests.push(CIRCLE_TAG);
  if (!lead.phone && str(b.phone, 40)) lead.phone = str(b.phone, 40);
  await saveLead(lead);
  if (isNew) await notifyAdmin(`New Reset Circle sign-up: ${name}`, [`${name} (${email}) wants to hear about the next Reset Circle gathering.`], `/admin/leads/${lead.id}`);
  return json({ ok: true });
}

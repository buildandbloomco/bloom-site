import { getLead, saveLead } from "@/lib/leads";
import { getSettings } from "@/lib/data";
import { error, json, requireAdmin } from "@/lib/http";
import { emailBrand, logSent, sendMany } from "@/lib/email";
import { renderEmail } from "@/lib/email-template";

type Ctx = { params: Promise<{ id: string }> };
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

// Email a lead from the admin in your Build & Bloom template. Replies go to your business email.
export async function POST(req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const lead = await getLead(id);
  if (!lead) return error("Lead not found.", 404);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return error("This lead doesn't have a valid email address.");
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const subject = str(b.subject, 160);
  const body = str(b.body, 12000);
  if (!subject) return error("Add a subject.");
  if (!body) return error("Write your message.");
  const [brand, settings] = await Promise.all([emailBrand(), getSettings()]);
  const { html, text } = renderEmail(brand, { body, heading: str(b.heading, 140), signoff: str(b.signoff, 200) });
  const r = await sendMany([{ to: lead.email, subject, html, text, replyTo: settings.email || undefined }]);
  if (!r.sent) return error(r.error || "The email didn't send. Try again.", 503);
  await logSent({ subject, audience: lead.name || lead.email, count: 1, sent: 1, failed: 0 });
  lead.emailed = [...(lead.emailed ?? []), { at: new Date().toISOString(), subject }].slice(-50);
  if (lead.status === "new") lead.status = "contacted";
  await saveLead(lead);
  return json({ ok: true, to: lead.email, status: lead.status, emailed: lead.emailed });
}

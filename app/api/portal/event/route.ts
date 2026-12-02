import { currentClient, isAdmin } from "@/lib/auth";
import { getCatalog, rateLimit } from "@/lib/data";
import { newId } from "@/lib/crypto";
import { error, json } from "@/lib/http";
import { cleanBrief, cleanInspo, cleanPalette, cleanVibe, forClient, getEventPlan, removeRow, saveEventPlan, upsertRow } from "@/lib/eventplans";
import { eventAccess } from "@/lib/eventaccess";
import { isEventService, type ModuleId } from "@/lib/eventplan-def";
import { notifyAdmin } from "@/lib/notify";

// What an event client can do in their suite: share their vision, react to mockups, add vendors, check off tasks, and ask for more.
export async function POST(req: Request) {
  const client = await currentClient();
  if (!client) return error("Your session ended. Please enter your access code again.", 401);
  if (!(await rateLimit(`event:${client.id}`, 600, 60 * 60))) return error("Too many changes at once. Give it a minute.", 429);
  const p = await getEventPlan(client.id);
  if (!p.enabled) return error("Your event suite isn't open yet.", 404);
  const { open } = await eventAccess(client, p);
  const can = (m: ModuleId) => open.includes(m);
  const x = await req.json().catch(() => ({}));
  const who = client.contactName || client.name;
  const desk = `/admin/planning/${client.id}`;
  const after: (() => Promise<void>)[] = [];

  // Design Studio
  if (x.palette) p.palette = cleanPalette(x.palette);
  if (x.vibe) p.vibe = cleanVibe(x.vibe);
  if (x.brief) p.brief = cleanBrief(x.brief, p.brief);
  if (x.inspiration) {
    const i = cleanInspo(x.inspiration, "client");
    if (!i) return error("Add a picture, or paste a link that starts with https://");
    if (p.inspiration.length >= 200) return error("Your inspiration board is full. Remove a few to add more.");
    p.inspiration.unshift(i);
  }
  if (typeof x.removeInspiration === "string") p.inspiration = p.inspiration.filter((i) => !(i.id === x.removeInspiration && i.by === "client"));
  if (x.submitBrief === true) {
    p.briefSubmittedAt = new Date().toISOString();
    after.push(() => notifyAdmin(`${client.name} shared their design vision`, [`${who} sent their colors, inspiration, and must-haves (${p.palette.length} colors, ${p.inspiration.length} inspiration pieces).`], `${desk}#design`));
  }

  // Mockups: approve, ask for changes, or comment
  if (x.mockup && typeof x.mockup.id === "string") {
    if (!can("mockups")) return error("Mockups open once your proposal is accepted.", 403);
    const m = p.mockups.find((r) => r.id === x.mockup.id && r.status !== "draft");
    if (!m) return error("We could not find that mockup.", 404);
    const text = String(x.mockup.text || "").trim().slice(0, 2000);
    if (x.mockup.decision === "approved" || x.mockup.decision === "changes") {
      if (x.mockup.decision === "changes" && !text) return error("Tell us what you would like changed.");
      if (await isAdmin()) return error("You are previewing as the admin. Only the client can approve or ask for changes.", 403);
      m.status = x.mockup.decision; m.decidedAt = new Date().toISOString();
      after.push(() => notifyAdmin(x.mockup.decision === "approved" ? `${client.name} approved a mockup` : `${client.name} asked for changes`, [`${who} ${x.mockup.decision === "approved" ? "approved" : "asked for changes to"} "${m.title}"${m.space ? ` (${m.space})` : ""}.`, text], `${desk}#mockups`));
    }
    if (text) m.thread.push({ id: newId(), at: new Date().toISOString(), by: "client", text });
  }

  // Vendors they booked themselves
  if (x.vendor) {
    if (!can("vendors")) return error("Vendors open once your proposal is accepted.", 403);
    const prev = p.vendors.find((v) => v.id === x.vendor.id);
    if (prev && prev.by !== "client") return error("Ask us to change vendors we added.", 403);
    const msg = upsertRow(p, "vendors", x.vendor, "client");
    if (msg) return error(msg);
    if (!prev) after.push(() => notifyAdmin(`${client.name} added a vendor`, [`${who} added ${String(x.vendor.role || "a vendor")}: ${String(x.vendor.name || "")}.`], `${desk}#vendors`));
  }
  if (typeof x.removeVendor === "string") {
    const v = p.vendors.find((r) => r.id === x.removeVendor);
    if (v?.by === "client") removeRow(p, "vendors", v.id);
  }

  // Checklist: they check off their own tasks
  if (x.task && typeof x.task.id === "string") {
    if (!can("checklist")) return error("The checklist opens once your proposal is accepted.", 403);
    const t = p.tasks.find((r) => r.id === x.task.id);
    if (!t || t.owner === "us") return error("That task is ours to check off.", 403);
    t.done = x.task.done === true;
  }

  // Ask to add a service
  if (x.request) {
    if (p.requests.filter((r) => r.status === "new").length >= 20) return error("You have several requests waiting. We will answer those first.");
    const catalog = await getCatalog();
    const svc = catalog.services.find((s) => s.id === String(x.request.serviceId) && s.active && isEventService(s.id));
    const note = String(x.request.note || "").trim().slice(0, 2000);
    if (!svc && !note) return error("Choose a service or tell us what you have in mind.");
    const label = svc?.name ?? "Something else";
    p.requests = [{ id: newId(), at: new Date().toISOString(), serviceId: svc?.id ?? "", label, note, status: "new" as const, reply: "" }, ...p.requests].slice(0, 60);
    after.push(() => notifyAdmin(`${client.name} asked to add to their event`, [`Request: ${label}`, note], `${desk}#requests`));
  }

  await saveEventPlan(client.id, p);
  for (const f of after) await f();
  return json(forClient(p));
}

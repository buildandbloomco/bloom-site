import { currentClient, isAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/data";
import { cleanBody } from "@/lib/rich-server";
import { error, json } from "@/lib/http";
import { notifyAdmin } from "@/lib/notify";
import { getNotebook, LIMITS, newEntry, saveNotebook } from "@/lib/notebook";
import { getPlan } from "@/lib/workspace";
import { portalGated } from "@/lib/gate";

// The client's own notebook. Admin previews can't read or write it, so private entries stay private.
async function who() {
  const client = await currentClient();
  if (!client) return { err: error("Your session ended. Please enter your access code again.", 401) };
  if (await isAdmin()) return { err: error("You're previewing this portal. The notebook belongs to your client, so it can't be edited from a preview.", 403) };
  if (await portalGated(client)) return { err: error("Your notebook opens once your proposal is accepted.", 403) };
  return { client };
}

export async function POST(req: Request) {
  const { client, err } = await who();
  if (err) return err;
  if (!(await rateLimit(`nb:${client!.id}`, 60, 60 * 60))) return error("Too many new pages at once. Try again in a bit.", 429);
  const b = await req.json().catch(() => ({}));
  const nb = await getNotebook(client!.id);
  if (nb.entries.length >= LIMITS.entries) return error("Your notebook is full. Delete an old page to make room.");
  const promptId = nb.prompts.some((p) => p.id === b.promptId) ? String(b.promptId) : "";
  const prompt = nb.prompts.find((p) => p.id === promptId);
  const e = newEntry(promptId, prompt?.sessionId ?? "");
  nb.entries.unshift(e);
  await saveNotebook(nb);
  return json({ entry: e });
}

export async function PUT(req: Request) {
  const { client, err } = await who();
  if (err) return err;
  const b = await req.json().catch(() => null);
  if (!b?.id) return error("Bad request.");
  const nb = await getNotebook(client!.id);
  const e = nb.entries.find((x) => x.id === b.id);
  if (!e) return error("That page was deleted.", 404);
  const plan = await getPlan(client!.id);
  const wasShared = e.shared;
  if (typeof b.title === "string") e.title = b.title.slice(0, LIMITS.title);
  if (typeof b.body === "string") e.body = cleanBody(b.body, LIMITS.body);
  if (typeof b.sessionId === "string") e.sessionId = plan.sessions.some((s) => s.id === b.sessionId) ? b.sessionId : "";
  if (typeof b.shared === "boolean") { e.shared = b.shared; e.sharedAt = b.shared ? (wasShared ? e.sharedAt : new Date().toISOString()) : null; }
  e.updatedAt = new Date().toISOString();
  e.editedBy = null;
  await saveNotebook(nb);
  if (!wasShared && e.shared && (await rateLimit(`nbshare:${client!.id}`, 6, 60 * 60))) {
    await notifyAdmin(`${client!.name} shared a notebook page with you`, [e.title ? `"${e.title}"` : "Untitled page", "Open your notebook to read it."], `/admin/notebook?client=${client!.id}`);
  }
  return json({ entry: e });
}

export async function DELETE(req: Request) {
  const { client, err } = await who();
  if (err) return err;
  const b = await req.json().catch(() => null);
  const nb = await getNotebook(client!.id);
  nb.entries = nb.entries.filter((x) => x.id !== b?.id);
  await saveNotebook(nb);
  return json({ ok: true });
}

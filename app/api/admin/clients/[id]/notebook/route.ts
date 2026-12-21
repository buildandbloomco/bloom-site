import { getClient } from "@/lib/data";
import { error, json, requireAdmin } from "@/lib/http";
import { getNotebook, LIMITS, newPrompt, saveNotebook, sharedView } from "@/lib/notebook";
import { getPlan } from "@/lib/workspace";

type Ctx = { params: Promise<{ id: string }> };

// Your side of a client's notebook: add or remove prompts. Only shared pages ever come back from here.
export async function POST(req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!(await getClient(id))) return error("Not found.", 404);
  const b = await req.json().catch(() => ({}));
  const text = String(b.text || "").trim();
  if (!text) return error("Write the question first.");
  const nb = await getNotebook(id);
  if (nb.prompts.length >= LIMITS.prompts) return error("That's a lot of prompts. Remove an old one first.");
  const plan = await getPlan(id);
  const sid = plan.sessions.some((s) => s.id === b.sessionId) ? String(b.sessionId) : "";
  nb.prompts.unshift(newPrompt(text, sid));
  await saveNotebook(nb);
  return json(sharedView(nb));
}

export async function DELETE(req: Request, ctx: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  const nb = await getNotebook(id);
  nb.prompts = nb.prompts.filter((p) => p.id !== b.promptId);
  await saveNotebook(nb);
  return json(sharedView(nb));
}

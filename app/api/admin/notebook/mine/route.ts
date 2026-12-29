import { cleanBody } from "@/lib/rich-server";
import { error, json, requireAdmin } from "@/lib/http";
import { getMyNotebook, LIMITS, newEntry, saveMyNotebook } from "@/lib/notebook";

// Your own notebook pages. Only you can see these.
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const nb = await getMyNotebook();
  if (nb.entries.length >= LIMITS.entries) return error("Your notebook is full. Delete an old page to make room.");
  const e = newEntry();
  if (typeof b.title === "string") e.title = b.title.slice(0, LIMITS.title);
  if (typeof b.body === "string") e.body = cleanBody(b.body, LIMITS.body);
  nb.entries.unshift(e);
  await saveMyNotebook(nb);
  return json({ entry: e });
}

export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const nb = await getMyNotebook();
  const e = nb.entries.find((x) => x.id === b?.id);
  if (!e) return error("That page was deleted.", 404);
  if (typeof b.title === "string") e.title = b.title.slice(0, LIMITS.title);
  if (typeof b.body === "string") e.body = cleanBody(b.body, LIMITS.body);
  e.updatedAt = new Date().toISOString();
  await saveMyNotebook(nb);
  return json({ entry: e });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const nb = await getMyNotebook();
  nb.entries = nb.entries.filter((x) => x.id !== b?.id);
  await saveMyNotebook(nb);
  return json({ ok: true });
}

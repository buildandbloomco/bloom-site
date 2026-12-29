import { cleanBody } from "@/lib/rich-server";
import { error, json, requireAdmin } from "@/lib/http";
import { getNotebook, LIMITS, saveNotebook, markSeen } from "@/lib/notebook";

// Edit the title or text of a page a client shared with you. Only shared pages; the client sees "Edited by Jadon".
export async function PUT(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  if (!b?.clientId || !b?.entryId) return error("Bad request.");
  const nb = await getNotebook(String(b.clientId));
  const e = nb.entries.find((x) => x.id === b.entryId);
  if (!e || !e.shared) return error("This page isn't shared with you anymore.", 409);
  if (typeof b.title === "string") e.title = b.title.slice(0, LIMITS.title);
  if (typeof b.body === "string") e.body = cleanBody(b.body, LIMITS.body);
  e.updatedAt = new Date().toISOString();
  e.editedBy = "Jadon";
  await saveNotebook(nb);
  await markSeen(nb.clientId, e.id, e.updatedAt);
  return json({ entry: e });
}

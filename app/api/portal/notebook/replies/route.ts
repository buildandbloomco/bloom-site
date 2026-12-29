import { currentClient } from "@/lib/auth";
import { error, json } from "@/lib/http";
import { getReplies, saveReplies } from "@/lib/notebook";

// The client opened a page: mark Jadon's replies on it as read
export async function POST(req: Request) {
  const client = await currentClient();
  if (!client) return error("Not signed in.", 401);
  const b = await req.json().catch(() => null);
  if (!b?.entryId) return error("Bad request.");
  const list = await getReplies(client.id);
  if (!list.some((r) => r.entryId === b.entryId && !r.readAt)) return json({ ok: true });
  const now = new Date().toISOString();
  await saveReplies(client.id, list.map((r) => (r.entryId === b.entryId && !r.readAt ? { ...r, readAt: now } : r)));
  return json({ ok: true });
}

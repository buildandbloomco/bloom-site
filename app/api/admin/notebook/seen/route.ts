import { error, json, requireAdmin } from "@/lib/http";
import { markSeen } from "@/lib/notebook";

// Mark a client's shared page as read
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  if (!b?.clientId || !b?.entryId || !b?.updatedAt) return error("Bad request.");
  await markSeen(String(b.clientId), String(b.entryId), String(b.updatedAt));
  return json({ ok: true });
}

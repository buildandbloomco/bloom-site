import { blankClient, getSettings, saveClient, setClientCode, uniqueSlug } from "@/lib/data";
import { generateCode } from "@/lib/crypto";
import { error, json, requireAdmin } from "@/lib/http";
import { cleanDetails, getEventPlan, saveEventPlan } from "@/lib/eventplans";

// Start a new event client: their portal, an access code, and their event suite, ready for a proposal.
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim().slice(0, 120);
  if (!name) return error("Add a name for this client, for example Lyndzi & Noah.");
  const client = blankClient(name, await getSettings());
  client.slug = await uniqueSlug(name);
  client.contactName = String(b.contactName || "").trim().slice(0, 120);
  client.email = String(b.email || "").trim().slice(0, 200);
  client.package.title = String(b.packageTitle || "").trim().slice(0, 120) || "Your event";
  client.nextSteps = [
    "Review your proposal and choose the option that feels right",
    "Sign your agreement and pay your retainer to reserve your date",
    "Share your colors, inspiration, and must-haves in your Design Studio",
    "Review your mockups and approve the look for each space",
  ];
  client.showBooking = false;
  await saveClient(client);
  for (let i = 0; i < 5; i++) {
    try { await setClientCode(client, generateCode()); break; } catch { /* rare collision, try again */ }
  }
  const plan = await getEventPlan(client.id);
  plan.enabled = true;
  plan.details = cleanDetails({ ...b, title: b.title || name });
  await saveEventPlan(client.id, plan);
  return json({ id: client.id });
}

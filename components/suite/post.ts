import type { EventPlan } from "@/lib/eventplan-def";

/** Send one change from the event suite. Returns the updated plan, or throws with a message to show. */
export async function suitePost(body: Record<string, unknown>): Promise<EventPlan> {
  const res = await fetch("/api/portal/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "That did not save. Please try again.");
  return j as EventPlan;
}

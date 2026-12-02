import "server-only";
import type { Client } from "./types";
import { getProposal } from "./proposals";
import { modulesFor, type EventPlan, type ModuleId } from "./eventplan-def";

/** What an event client can open. Before they accept a proposal, only the Design Studio is open; `included` also lists what their proposal would open. */
export async function eventAccess(client: Client, plan: EventPlan): Promise<{ booked: boolean; open: ModuleId[]; included: ModuleId[] }> {
  const proposal = await getProposal(client.id);
  const booked = proposal?.status === "accepted" || client.status === "active" || client.status === "completed" || client.billing === "none";
  // Before they book, show what their proposal would open (locked), so they can see what is coming
  const proposed = !booked && proposal && proposal.status === "sent" ? proposal.options.flatMap((o) => o.serviceIds) : [];
  const included = modulesFor(plan, booked ? client.package.serviceIds : [...client.package.serviceIds, ...proposed]);
  return { booked, included, open: booked ? included : ["design"] };
}

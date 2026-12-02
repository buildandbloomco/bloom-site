import "server-only";
import type { Client } from "./types";
import { getEventPlan } from "./eventplans";
import { eventAccess } from "./eventaccess";
import { getProposal } from "./proposals";
import type { EventPlan, ModuleId } from "./eventplan-def";

const SHORT: Record<ModuleId, string> = { design: "Design", mockups: "Mockups", budget: "Budget", tables: "Tables", timeline: "Timeline", vendors: "Vendors", checklist: "Checklist" };

export interface Suite { plan: EventPlan; booked: boolean; open: ModuleId[]; included: ModuleId[]; nav: [string, string][]; title: string }

/** Everything the event suite header and pages need, or null when this client does not have an event suite */
export async function getSuite(client: Client): Promise<Suite | null> {
  const plan = await getEventPlan(client.id);
  if (!plan.enabled) return null;
  const { booked, open, included } = await eventAccess(client, plan);
  const proposal = await getProposal(client.id);
  const base = `/p/${client.slug}`;
  const nav: [string, string][] = [["Home", base]];
  if (proposal && proposal.status !== "draft") nav.push(["Proposal", `${base}/proposal`]);
  for (const m of open) nav.push([SHORT[m], `${base}/suite/${m}`]);
  nav.push(["Files", `${base}/suite/files`]);
  return { plan, booked, open, included, nav, title: plan.details.title || client.name };
}

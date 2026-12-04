import "server-only";
import type { Client } from "./types";
import { amountPaid } from "./data";
import { getProposal } from "./proposals";

/**
 * When "keep the portal closed until paid" is on: true until they accept their proposal and pay the retainer.
 * Until then they see only their proposal, agreement, and payment.
 */
export async function portalGated(client: Client): Promise<boolean> {
  if (!client.gateUntilPaid || client.billing === "none") return false;
  const p = await getProposal(client.id);
  if (p && p.status !== "accepted") return true;
  const retainer = client.investment.schedule?.[0]?.amount ?? client.investment.retainer;
  return retainer > 0 && amountPaid(client) + 0.005 < retainer;
}

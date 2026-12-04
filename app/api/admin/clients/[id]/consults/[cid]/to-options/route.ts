import { getClient, saveClient } from "@/lib/data";
import { error, json, requireAdmin } from "@/lib/http";
import { getProposal, saveProposal } from "@/lib/proposals";
import { newId } from "@/lib/crypto";
import { normalizeConsult, parseIncludes, parsePriceLines } from "@/lib/consult";
import type { Proposal, ProposalOption } from "@/lib/proposal-def";

// Build the client's proposal from the options drafted on a consult sheet. It is saved as a draft for you to review and send.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string; cid: string }> }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const { id, cid } = await ctx.params;
  const c = await getClient(id);
  if (!c) return error("Client not found.", 404);
  const sheet = c.consults.find((x) => x.id === cid);
  if (!sheet) return error("Sheet not found.", 404);
  normalizeConsult(sheet);
  const drafts = (sheet.options ?? []).filter((o) => o.name.trim());
  if (!drafts.length) return error("Add at least one option with a name first.");
  const options: ProposalOption[] = [];
  for (const o of drafts) {
    const lineItems = parsePriceLines(o.prices);
    if (!lineItems.length) return error(`"${o.name}" needs at least one price line, like "Strategy session: 300".`);
    const total = lineItems.reduce((t, l) => t + l.amount, 0);
    options.push({
      id: newId(), name: o.name.trim(), badge: o.badge.trim(), recommended: o.recommended, summary: o.summary.trim(),
      serviceIds: [...sheet.serviceIds], customItems: parseIncludes(o.includes), lineItems,
      retainer: Math.min(o.retainer, total),
    });
  }
  let seen = false;
  for (const o of options) { if (o.recommended && seen) o.recommended = false; if (o.recommended) seen = true; }

  const cur = await getProposal(id);
  if (cur?.status === "accepted") return error("Their proposal is already accepted. Open it and choose Revise first.");
  const intro = sheet.goals.trim()
    ? `Thank you for our conversation. Here is what I heard: ${sheet.goals.trim().replace(/\s+/g, " ").slice(0, 600)}${/[.!?]$/.test(sheet.goals.trim()) ? "" : "."} Each option below is built around that.`
    : "Thank you for our conversation. Each option below is built around what you shared.";
  const p: Proposal = {
    status: "draft", intro: cur?.intro && cur.status === "draft" && cur.intro.trim() ? cur.intro : intro, expires: cur?.expires ?? "",
    options, sentAt: null, viewedAt: null, acceptedAt: null, acceptedOptionId: "", acceptedName: "", acceptedTitle: "", acceptedIp: "",
  };
  await saveProposal(id, p);
  if (sheet.tier) c.tier = sheet.tier;
  sheet.quote.appliedAt = new Date().toISOString();
  await saveClient(c);
  return json({ ok: true, count: options.length, wasSent: cur?.status === "sent" });
}

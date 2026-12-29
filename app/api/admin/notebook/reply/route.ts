import { getClient, getSettings } from "@/lib/data";
import { error, json, requireAdmin, siteOrigin } from "@/lib/http";
import { getNotebook, getReplies, REPLY_MAX, saveReplies } from "@/lib/notebook";
import { newId } from "@/lib/crypto";
import { sendEmail } from "@/lib/invite";
import { renderEmail } from "@/lib/email-template";
import { emailBrand } from "@/lib/email";

// Reply under a page a client shared with you. Their page itself is never changed.
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  const body = String(b?.body ?? "").trim().slice(0, REPLY_MAX);
  if (!b?.clientId || !b?.entryId) return error("Bad request.");
  if (!body) return error("Write a reply first.");
  const client = await getClient(String(b.clientId));
  if (!client) return error("Client not found.", 404);
  const entry = (await getNotebook(client.id)).entries.find((e) => e.id === b.entryId);
  if (!entry || !entry.shared) return error("This page isn't shared with you anymore.", 409);
  const reply = { id: newId(), entryId: entry.id, body, createdAt: new Date().toISOString(), readAt: null };
  await saveReplies(client.id, [...(await getReplies(client.id)), reply]);

  let emailed = false;
  if (b.email && client.email) {
    const [settings, origin] = await Promise.all([getSettings(), siteOrigin()]);
    const first = (client.contactName || client.name || "").split(" ")[0] || "there";
    const { html, text } = renderEmail(await emailBrand(origin), {
      eyebrow: "Your notebook",
      heading: "Jadon replied to your page",
      body: `Hi ${first},\n\nI read the page you shared${entry.title.trim() ? `, **${entry.title.trim()}**` : ""}, and I left you a note under it. Your page is just as you wrote it.`,
      buttons: [{ label: "Open my notebook", url: `${origin}/p/${client.slug}/notebook` }],
      note: "Your notebook stays private. Only the pages you choose to share come to me.",
      signoff: `With care,\nJadon\n${settings.brandName}`,
    });
    const sent = await sendEmail({ to: [client.email], subject: "Jadon replied in your notebook", text, html, replyTo: settings.email || undefined });
    emailed = sent.ok;
  }
  return json({ reply, emailed });
}

export async function DELETE(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const b = await req.json().catch(() => null);
  if (!b?.clientId || !b?.id) return error("Bad request.");
  const list = await getReplies(String(b.clientId));
  await saveReplies(String(b.clientId), list.filter((r) => r.id !== b.id));
  return json({ ok: true });
}

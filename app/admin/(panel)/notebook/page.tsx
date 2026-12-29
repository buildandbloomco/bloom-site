import "@/components/portal/notebook.css";
import { allReplies, allSharedPages, getMyNotebook } from "@/lib/notebook";
import { listClients } from "@/lib/data";
import { getPlan } from "@/lib/workspace";
import { getNotebook } from "@/lib/notebook";
import AdminNotebook from "@/components/admin/AdminNotebook";
import { showBody } from "@/lib/rich-server";

export const dynamic = "force-dynamic";

export default async function NotebookAdminPage({ searchParams }: { searchParams: Promise<{ tab?: string; client?: string }> }) {
  const [{ tab, client }, shared, mine, clients, replies] = await Promise.all([searchParams, allSharedPages(), getMyNotebook(), listClients(), allReplies()]);
  const names = new Map(clients.map((c) => [c.id, c.name]));
  const ids = [...new Set(shared.map((p) => p.clientId))];
  const extra = new Map(await Promise.all(ids.map(async (id) => {
    const [plan, nb] = await Promise.all([getPlan(id), getNotebook(id)]);
    return [id, { sessions: new Map(plan.sessions.map((s) => [s.id, s.title || "a session"])), prompts: new Map(nb.prompts.map((p) => [p.id, p.text])) }] as const;
  })));
  const pages = shared
    .filter((p) => names.has(p.clientId))
    .map((p) => ({ ...p, clientName: names.get(p.clientId)!, sessionTitle: extra.get(p.clientId)?.sessions.get(p.sessionId) ?? "", promptText: extra.get(p.clientId)?.prompts.get(p.promptId) ?? "", html: showBody(p.body), replies: (replies[p.clientId] ?? []).filter((r) => r.entryId === p.id), hasEmail: !!clients.find((c) => c.id === p.clientId)?.email }));
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div>
        <h1 style={{ margin: 0 }}>Notebook</h1>
        <p className="muted" style={{ margin: "6px 0 0" }}>Pages your clients share with you, and your own private pages.</p>
      </div>
      <AdminNotebook shared={pages} mine={mine.entries} startTab={tab === "mine" ? "mine" : "shared"} startClient={client && names.has(client) ? client : ""} />
    </div>
  );
}

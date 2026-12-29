import "@/components/portal-nav.css";
import "@/components/portal/workspace.css";
import "@/components/portal/notebook.css";
import { redirect } from "next/navigation";
import { currentClient, isAdmin, portalFallback } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { portalGated } from "@/lib/gate";
import { getNotebook, getReplies } from "@/lib/notebook";
import { getPlan } from "@/lib/workspace";
import PortalTop from "@/components/portal/PortalTop";
import NotebookClient from "@/components/portal/NotebookClient";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notebook", robots: { index: false, follow: false } };

export default async function NotebookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const client = await currentClient();
  if (!client || client.slug !== slug || client.status === "archived") redirect(await portalFallback(slug, `/notebook`));
  if (await portalGated(client)) redirect(`/p/${slug}`);
  const [settings, plan, nb, preview, replies] = await Promise.all([getSettings(), getPlan(client.id), getNotebook(client.id), isAdmin(), getReplies(client.id)]);
  const sessions = plan.enabled ? plan.sessions.map((s) => ({ id: s.id, title: s.title || "Session", date: s.date })) : [];
  return (
    <>
      <PortalTop slug={slug} brand={settings.brandName} title="notebook" />
      <main className="section" style={{ paddingTop: 48 }}>
        <div className="wrap stack" style={{ gap: 24 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">Your notebook</p>
            <h1 style={{ margin: 0 }}>A place to think out loud</h1>
            <p className="muted" style={{ maxWidth: 640 }}>Write whatever comes up between our sessions. Every page is private to you. If you want me to read one before we meet, turn on &ldquo;Share with Jadon.&rdquo;</p>
          </div>
          {preview ? (
            <div className="card">
              <p style={{ margin: 0 }}><strong>You&rsquo;re previewing {client.name}&rsquo;s portal.</strong> Their notebook is private, so it doesn&rsquo;t open in a preview. Pages they share show up in their meeting view in your admin.</p>
            </div>
          ) : (
            <NotebookClient initial={nb.entries} prompts={nb.prompts} sessions={sessions} owner="Jadon" replies={replies} />
          )}
        </div>
      </main>
    </>
  );
}

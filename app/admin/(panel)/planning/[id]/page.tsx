import { notFound } from "next/navigation";
import Link from "next/link";
import { getCatalog, getClient } from "@/lib/data";
import { decryptCode } from "@/lib/crypto";
import { siteOrigin } from "@/lib/http";
import { getEventPlan } from "@/lib/eventplans";
import { eventAccess } from "@/lib/eventaccess";
import { getProposal } from "@/lib/proposals";
import { proposalState } from "@/lib/proposal-def";
import { listAgreements } from "@/lib/agreements";
import { listFiles } from "@/lib/files";
import { daysUntil } from "@/lib/eventplan-def";
import { longDate, nowET } from "@/lib/booking";
import EventPlanAdmin from "@/components/admin/planning/EventPlanAdmin";
import CopyText from "@/components/admin/planning/CopyText";
import SharedFiles from "@/components/SharedFiles";
import "@/components/admin/planning/planning.css";

export const dynamic = "force-dynamic";

export default async function PlanningClient({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await getClient(id);
  if (!client) notFound();
  const [plan, proposal, agreements, files, catalog, origin] = await Promise.all([getEventPlan(id), getProposal(id), listAgreements(id), listFiles(id), getCatalog(), siteOrigin()]);
  const { booked } = await eventAccess(client, plan);
  const today = nowET().date;
  const st = proposalState(proposal, today);
  const days = daysUntil(plan.details.date, today);
  const code = client.codeEnc ? decryptCode(client.codeEnc) : "";
  const services = client.package.serviceIds.map((s) => catalog.services.find((x) => x.id === s)?.name).filter(Boolean);
  const first = (client.contactName || client.name).split(" ")[0];
  const invite = `Hi ${first},\n\nYour private event suite is ready. It is where you will find your proposal, and once you book, your mockups, budget, and every detail of your day.\n\nOpen it here: ${origin}/portal\nYour access code: ${code}\n\nWe can't wait to create this with you.\n\nBuild & Bloom Collective`;

  return (
    <div className="stack" style={{ gap: 22 }}>
      <Link href="/admin/planning" className="small">&larr; Event planning</Link>
      <div className="row between" style={{ gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="stack" style={{ gap: 4 }}>
          <p className="eyebrow">{plan.details.type || "Event"}{days !== null ? ` · ${days === 0 ? "Today" : days > 0 ? `${days} days to go` : `${-days} days ago`}` : ""}</p>
          <h2 style={{ margin: 0 }}>{plan.details.title || client.name}</h2>
          <p className="muted" style={{ margin: 0 }}>{[plan.details.date ? longDate(plan.details.date) : "Date to confirm", plan.details.venue, plan.details.guests ? `${plan.details.guests} guests` : ""].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <Link className="btn btn-sm btn-primary" href={`/admin/clients/${id}/proposal`}>{proposal ? "Proposal" : "Create the proposal"}</Link>
          <Link className="btn btn-sm btn-ghost" href={`/admin/clients/${id}/agreements`}>Agreements</Link>
          <Link className="btn btn-sm btn-ghost" href={`/admin/clients/${id}/desk`}>Meeting view</Link>
          <Link className="btn btn-sm btn-ghost" href={`/admin/clients/${id}`}>Client settings</Link>
        </div>
      </div>

      <div className="grid-3">
        <section className="panel" style={{ gap: 6 }}>
          <span className="muted small">Proposal</span>
          <strong>{st ? st.label : "Not started"}</strong>
          <span className="small muted">{services.length ? services.join(", ") : "Services are set in the proposal"}</span>
        </section>
        <section className="panel" style={{ gap: 6 }}>
          <span className="muted small">Agreement</span>
          <strong>{agreements.find((a) => a.status === "signed") ? "Signed" : agreements.some((a) => a.status === "sent") ? "Waiting for signature" : agreements.length ? "Draft" : "Not yet"}</strong>
          <span className="small muted">Written automatically when they accept, from Settings, Client contracts.</span>
        </section>
        <section className="panel" style={{ gap: 6 }}>
          <span className="muted small">Access code</span>
          <strong style={{ letterSpacing: "0.08em" }}>{code || "None"}</strong>
          {code && <CopyText text={invite} label="Copy invite message" />}
        </section>
      </div>

      <EventPlanAdmin clientId={id} slug={client.slug} initial={plan} serviceIds={client.package.serviceIds} booked={booked} />

      <section className="panel">
        <h3>Shared files</h3>
        <p className="small muted" style={{ margin: 0 }}>Contracts from the venue, floor plans, vendor quotes. They see these in their suite.</p>
        <SharedFiles initial={files} as="us" clientId={id} />
      </section>
    </div>
  );
}

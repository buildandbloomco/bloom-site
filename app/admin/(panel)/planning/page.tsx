import Link from "next/link";
import { listClients } from "@/lib/data";
import { allEventPlans } from "@/lib/eventplans";
import { allProposals } from "@/lib/proposals";
import { proposalState } from "@/lib/proposal-def";
import { budgetSummary, daysUntil, swatchColor } from "@/lib/eventplan-def";
import { nowET, longDate } from "@/lib/booking";
import { money } from "@/lib/format";
import NewEventClient from "@/components/admin/planning/NewEventClient";
import "@/components/admin/planning/planning.css";
import { seedLyndziNoah } from "@/lib/seed-lyndzi";

export const dynamic = "force-dynamic";

export default async function PlanningHome() {
  await seedLyndziNoah();
  const [clients, plans, proposals] = await Promise.all([listClients(), allEventPlans(), allProposals()]);
  const today = nowET().date;
  const rows = clients
    .filter((c) => plans[c.id]?.enabled && c.status !== "archived")
    .map((c) => {
      const p = plans[c.id];
      return { c, p, days: daysUntil(p.details?.date ?? "", today), b: budgetSummary({ budget: p.budget ?? { amount: 0 }, purchases: p.purchases ?? [] }) };
    })
    .sort((a, b) => (a.p.details?.date || "9999").localeCompare(b.p.details?.date || "9999"));
  const upcoming = rows.filter((r) => r.days === null || r.days >= 0);
  const past = rows.filter((r) => r.days !== null && r.days < 0);
  const waiting = rows.flatMap((r) => (r.p.mockups ?? []).filter((m) => m.status === "changes").map((m) => ({ r, m })));
  const reqs = rows.flatMap((r) => (r.p.requests ?? []).filter((q) => q.status === "new").map((q) => ({ r, q })));

  const card = ({ c, p, days, b }: (typeof rows)[number]) => {
    const st = proposalState(proposals[c.id] ?? null, today);
    const review = (p.mockups ?? []).filter((m) => m.status === "shared").length;
    return (
      <Link key={c.id} href={`/admin/planning/${c.id}`} className="pl-card">
        <div className="pl-swatches" aria-hidden="true">{(p.palette ?? []).slice(0, 8).map((s) => <span key={s.id} style={{ background: swatchColor(s.hex) }} />)}</div>
        <div className="stack" style={{ gap: 4 }}>
          <span className="eyebrow" style={{ fontSize: "0.72rem" }}>{p.details?.type || "Event"}{days !== null ? ` · ${days === 0 ? "Today" : days > 0 ? `${days} days to go` : `${-days} days ago`}` : ""}</span>
          <strong className="pl-title">{p.details?.title || c.name}</strong>
          <span className="small muted">{[p.details?.date ? longDate(p.details.date) : "Date to confirm", p.details?.venue, p.details?.guests ? `${p.details.guests} guests` : ""].filter(Boolean).join(" · ")}</span>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {st && <span className={`tag ${st.tone}`}>{st.label}</span>}
          {review > 0 && <span className="tag gold">{review} mockup{review === 1 ? "" : "s"} with them</span>}
          {(p.mockups ?? []).some((m) => m.status === "changes") && <span className="tag rust">Changes requested</span>}
        </div>
        {b.amount > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <div className="pl-bar" aria-hidden="true"><span style={{ width: `${b.pct}%` }} /><i style={{ width: `${b.plannedPct}%` }} /></div>
            <span className="small">{money(b.spent)} spent of {money(b.amount)} · <strong>{money(b.remaining)} left</strong></span>
          </div>
        )}
      </Link>
    );
  };

  return (
    <div className="stack" style={{ gap: 26 }}>
      <div className="row between" style={{ gap: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div className="stack" style={{ gap: 4 }}>
          <p className="eyebrow">What you offer</p>
          <h2>Event planning</h2>
          <p className="muted" style={{ margin: 0, maxWidth: 640 }}>Each event client gets a private suite: their proposal first, then the parts of planning they booked, such as mockups, budget and purchases, table design, and the timeline.</p>
        </div>
        <NewEventClient />
      </div>

      {(waiting.length > 0 || reqs.length > 0) && (
        <section className="panel">
          <h3>Waiting on you</h3>
          {waiting.map(({ r, m }) => (
            <div key={m.id} className="row between" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
              <span><strong>{r.p.details?.title || r.c.name}</strong> asked for changes to &ldquo;{m.title}&rdquo;</span>
              <Link className="btn btn-sm btn-ghost" href={`/admin/planning/${r.c.id}#mockups`}>Open</Link>
            </div>
          ))}
          {reqs.map(({ r, q }) => (
            <div key={q.id} className="row between" style={{ borderTop: "1px solid var(--line)", paddingTop: 10 }}>
              <span><strong>{r.p.details?.title || r.c.name}</strong> asked to add {q.label}</span>
              <Link className="btn btn-sm btn-ghost" href={`/admin/planning/${r.c.id}#requests`}>Open</Link>
            </div>
          ))}
        </section>
      )}

      {upcoming.length === 0 && past.length === 0 ? (
        <section className="panel">
          <h3>No event clients yet</h3>
          <p className="muted" style={{ margin: 0 }}>Click &ldquo;New event client&rdquo; to start one. You can also turn on the event suite for any existing client from their Meeting view.</p>
        </section>
      ) : (
        <div className="pl-grid">{upcoming.map(card)}</div>
      )}

      {past.length > 0 && (
        <details className="panel">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Past events ({past.length})</summary>
          <div className="pl-grid" style={{ marginTop: 16 }}>{past.reverse().map(card)}</div>
        </details>
      )}

      <section className="panel">
        <h3>How it works</h3>
        <ol className="small" style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6 }}>
          <li>Create the event client. Their suite opens right away with the Design Studio, so they can share colors and inspiration before they book.</li>
          <li>Build their proposal with the event services in Services &amp; add-ons (Event Decor &amp; Design, Partial Event Planning, Event Planning &amp; Experiential Design, Day-of Coordination, and the event add-ons). Mix and match, and add new services any time.</li>
          <li>When they accept, the parts of the suite that match what they booked open for them. You can turn any part on or off by hand on their page.</li>
          <li>Share mockups for approval, log purchases as you buy, and their budget updates on its own.</li>
        </ol>
      </section>
    </div>
  );
}

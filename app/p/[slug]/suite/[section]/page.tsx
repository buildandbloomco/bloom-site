import "@/components/suite/suite.css";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentClient, portalFallback } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { getSuite } from "@/lib/suite";
import { forClient } from "@/lib/eventplans";
import { listFiles } from "@/lib/files";
import { listAgreements } from "@/lib/agreements";
import { budgetSummary, inkOn, MODULE, MODULES, swatchColor, type EventPlan, type ModuleId } from "@/lib/eventplan-def";
import { longDate, nowET } from "@/lib/booking";
import { money, shortDate } from "@/lib/format";
import SuiteTop from "@/components/suite/SuiteTop";
import DesignStudio from "@/components/suite/DesignStudio";
import BloomBackdrop from "@/components/suite/BloomBackdrop";
import MockupGallery from "@/components/suite/MockupGallery";
import VendorsView from "@/components/suite/VendorsView";
import ChecklistView from "@/components/suite/ChecklistView";
import SharedFiles from "@/components/SharedFiles";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your Event", robots: { index: false, follow: false } };

const SECTIONS = [...MODULES.map((m) => m.id), "files"] as const;
type Section = (typeof SECTIONS)[number];

export default async function SuiteSection({ params }: { params: Promise<{ slug: string; section: string }> }) {
  const { slug, section } = await params;
  const client = await currentClient();
  if (!client || client.slug !== slug || client.status === "archived") redirect(await portalFallback(slug, `/suite/${section}`));
  if (!SECTIONS.includes(section as Section)) notFound();
  const suite = await getSuite(client);
  if (!suite) redirect(`/p/${slug}`);
  const settings = await getSettings();
  const plan = forClient(suite.plan);
  const today = nowET().date;
  const here = `/p/${slug}/suite/${section}`;
  const isModule = section !== "files";
  const n = isModule ? MODULES.findIndex((m) => m.id === section) : -1;
  const head = isModule ? { eyebrow: MODULE[section as ModuleId].label, title: TITLES[section as ModuleId], blurb: MODULE[section as ModuleId].blurb } : { eyebrow: "Files & agreements", title: "Everything we share", blurb: "Venue contracts, floor plans, receipts, and your signed agreement, all in one place." };
  const locked = isModule && !suite.open.includes(section as ModuleId);

  return (
    <div className="st">
      <SuiteTop nav={suite.nav} current={here} title={suite.title} brand={settings.brandName} />
      {locked ? (
        <div className="st-locked st-narrow">
          <span className="st-eyebrow">{head.eyebrow}</span>
          <span className="st-display">{suite.booked ? "Not part of your plan yet" : "Opens when you book"}</span>
          <p className="st-muted" style={{ maxWidth: 520, margin: "0 auto 26px" }}>{suite.booked ? "Want to add it? Ask from your suite's home page and we will share the details." : "Once you accept your proposal, this part of your suite opens for you."}</p>
          <Link className="st-btn" href={`/p/${slug}`}>Back to your suite</Link>
        </div>
      ) : (
        <main className={`st-section${section === "design" ? " has-bloom" : ""}`}>
          {section === "design" && <BloomBackdrop palette={plan.palette} />}
          <div className="st-wrap">
            <div className="st-head">
              <span className="st-eyebrow">{n >= 0 ? `${String(n + 1).padStart(2, "0")} · ` : ""}{head.eyebrow}</span>
              <h2>{head.title}</h2>
              <p>{head.blurb}</p>
            </div>
            {section === "design" && <DesignStudio initial={plan} clientId={client.id} />}
            {section === "mockups" && <MockupGallery initial={plan.mockups} spaces={plan.spaces} />}
            {section === "budget" && <Budget plan={plan} />}
            {section === "tables" && <Tables plan={plan} />}
            {section === "timeline" && <Timeline plan={plan} />}
            {section === "vendors" && <VendorsView initial={plan.vendors} />}
            {section === "checklist" && <ChecklistView initial={plan.tasks} today={today} />}
            {section === "files" && <Files clientId={client.id} slug={slug} />}
          </div>
        </main>
      )}
    </div>
  );
}

const TITLES: Record<ModuleId, string> = {
  design: "Your Design Studio", mockups: "Your mockups", budget: "Budget & purchases",
  tables: "Every table, designed", timeline: "The day, hour by hour", vendors: "Your vendor team", checklist: "The path to your day",
};

function Budget({ plan }: { plan: EventPlan }) {
  const b = budgetSummary(plan);
  const rows = plan.purchases.filter((p) => p.status !== "returned");
  const spaces = [...plan.spaces, ...new Set(rows.map((r) => r.space).filter((s) => s && !plan.spaces.includes(s))), ""];
  return (
    <div className="stack" style={{ gap: 50 }}>
      <div>
        <div className="st-money">
          <div><div className="k">{plan.budget.label || "Budget"}</div><div className="v">{money(b.amount)}</div></div>
          <div><div className="k">Spent</div><div className="v">{money(b.spent)}</div></div>
          <div><div className="k">Planned</div><div className="v">{money(b.planned)}</div></div>
          <div><div className="k">Remaining</div><div className={`v ${b.remaining < 0 ? "neg" : ""}`}>{money(b.remaining)}</div></div>
        </div>
        <div className="st-bar" aria-hidden="true"><span style={{ width: `${b.pct}%` }} /><i style={{ width: `${b.plannedPct}%` }} /></div>
        <div className="st-legend"><span><i style={{ background: "var(--st-ink)" }} />Spent</span><span><i style={{ background: "var(--st-gold)" }} />Planned, not bought yet</span><span>{money(b.afterPlanned)} left after planned purchases</span></div>
        {plan.budget.note && <p className="st-muted" style={{ textAlign: "center", marginTop: 18 }}>{plan.budget.note}</p>}
      </div>
      {rows.length === 0 ? <div className="st-empty"><span className="st-display">Nothing purchased yet</span>Every item appears here as we plan and buy it, with photos and receipts.</div> : spaces.map((s) => {
        const list = rows.filter((r) => (r.space || "") === s);
        if (!list.length) return null;
        const total = list.reduce((t, r) => t + (r.status === "purchased" ? r.actual || r.estimate : r.estimate), 0);
        return (
          <section key={s || "other"}>
            <div className="st-space-title"><h3>{s || "Everything else"}</h3><span className="st-eyebrow" style={{ whiteSpace: "nowrap" }}>{money(total)}</span></div>
            <div className="st-table-wrap">
              <table className="st-ledger">
                <thead><tr><th>Item</th><th>From</th><th>Status</th><th className="num">Amount</th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><div className="item">{r.photo ? <img src={r.photo} alt="" /> : null}<div><strong>{r.item}</strong>{r.qty > 1 ? <span className="st-muted"> × {r.qty}</span> : null}{r.note ? <div className="st-muted small">{r.note}</div> : null}</div></div></td>
                      <td className="st-muted">{r.store}</td>
                      <td><span className={`st-pill ${r.status === "purchased" ? "done" : "wait"}`}>{r.status === "purchased" ? `Bought${r.date ? ` ${shortDate(r.date).replace(/, \d{4}$/, "")}` : ""}` : "Planned"}</span>{r.receipt ? <> <a className="small" href={r.receipt} target="_blank" rel="noopener noreferrer">Receipt</a></> : null}</td>
                      <td className="num">{money(r.status === "purchased" ? r.actual || r.estimate : r.estimate)}{r.status === "planned" ? <div className="st-muted small">estimate</div> : null}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Tables({ plan }: { plan: EventPlan }) {
  if (!plan.tables.length) return <div className="st-empty"><span className="st-display">Your tables are being designed</span>Each table&rsquo;s colors and details will appear here.</div>;
  const shape = (s: string) => (s === "Long" || s === "Head" || s === "Display" ? "long" : s === "Square" ? "square" : "");
  return (
    <div className="st-tables">
      {plan.tables.map((t) => (
        <article key={t.id} className="st-tcard">
          <div className="cloth" style={{ background: swatchColor(t.linenHex), color: inkOn(t.linenHex) }}>
            <span className="num">{t.name}</span>
            <span className={`shape ${shape(t.shape)}`} aria-hidden="true" />
            {t.accentHex && <span className="acc" style={{ background: t.accentHex }} title={t.accent} />}
          </div>
          <div className="body">
            <h4>{t.linen || t.name}{t.accent ? <span className="st-muted" style={{ fontSize: "1rem" }}> with {t.accent.toLowerCase()}</span> : null}</h4>
            <span className="k">{t.shape}{t.seats ? ` · ${t.seats} guests` : ""}</span>
            {t.centerpiece && <span style={{ color: "var(--st-ink-2)" }}>{t.centerpiece}</span>}
            {t.note && <span className="st-muted small">{t.note}</span>}
          </div>
        </article>
      ))}
    </div>
  );
}

function Timeline({ plan }: { plan: EventPlan }) {
  if (!plan.timeline.length) return <div className="st-empty"><span className="st-display">Your timeline is coming together</span>Setup, the celebration, and breakdown will appear here hour by hour.</div>;
  const days = [...new Set(plan.timeline.map((t) => t.day))];
  return (
    <div className="st-narrow">
      {days.map((d) => (
        <div key={d || "day"} className="st-day">
          <h3>{d ? longDate(d) : "The day"}</h3>
          <div className="st-line">
            {plan.timeline.filter((t) => t.day === d).map((t) => (
              <div key={t.id} className="st-moment">
                <span className="t">{t.time}</span>
                <strong>{t.title}</strong>
                {(t.detail || t.who) && <p>{t.detail}{t.detail && t.who ? " · " : ""}{t.who ? <span className="st-muted">{t.who}</span> : null}</p>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

async function Files({ clientId, slug }: { clientId: string; slug: string }) {
  const [files, agreements] = await Promise.all([listFiles(clientId), listAgreements(clientId)]);
  const mine = agreements.filter((a) => a.status !== "draft");
  return (
    <div className="st-grid-2 st-files" style={{ alignItems: "start" }}>
      <div className="st-card stack" style={{ gap: 14 }}>
        <h3>Shared files</h3>
        <SharedFiles initial={files} as="client" clientId={clientId} />
      </div>
      <div className="st-card stack" style={{ gap: 14 }}>
        <h3>Agreements</h3>
        {mine.length === 0 && <p className="st-muted" style={{ margin: 0 }}>Your agreement appears here once your proposal is accepted.</p>}
        {mine.map((a) => (
          <div key={a.id} className="st-task">
            <span className="what">{a.title}<br /><span className="st-muted small">{a.status === "signed" ? `Signed by ${a.signedName} on ${shortDate(a.signedAt ?? "")}` : "Waiting for your signature"}</span></span>
            <Link className={`st-btn sm ${a.status === "signed" ? "" : "solid"}`} href={`/p/${slug}/agreements/${a.id}`}>{a.status === "signed" ? "View" : "Sign"}</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

import "./suite.css";
import Link from "next/link";
import type { Client, PublicClient, Service, Settings } from "@/lib/types";
import type { Proposal } from "@/lib/proposal-def";
import { isExpired } from "@/lib/proposal-def";
import type { Agreement } from "@/lib/agreements";
import type { Suite } from "@/lib/suite";
import { budgetSummary, daysUntil, MODULE, swatchColor, type ModuleId } from "@/lib/eventplan-def";
import { longDate } from "@/lib/booking";
import { money, priceLabel, shortDate } from "@/lib/format";
import SuiteTop from "./SuiteTop";
import SuiteRequests from "./SuiteRequests";
import AddOnsAndPay from "@/components/AddOnsAndPay";

interface Props {
  client: Client; pub: PublicClient; settings: Settings; suite: Suite; proposal: Proposal | null; agreements: Agreement[]; today: string;
  paid: number; owe: number; paidBanner: boolean; canceled: boolean; pendingZelle: { amount: number; at: string }[]; offers: Service[];
}

const NUM = ["01", "02", "03", "04", "05", "06", "07"];

/** The front door of an event client's suite */
export default function SuiteHome({ client, pub, settings, suite, proposal, agreements, today, paid, owe, paidBanner, canceled, pendingZelle, offers }: Props) {
  const { plan, open, included, booked } = suite;
  const d = plan.details;
  const base = `/p/${client.slug}`;
  const first = (client.contactName || client.name).split(" ")[0];
  const days = daysUntil(d.date, today);
  const b = budgetSummary(plan);
  const proposalOpen = proposal?.status === "sent" && !isExpired(proposal, today);
  const toSign = agreements.filter((a) => a.status === "sent");
  const noPay = client.billing === "none";
  const hasInvestment = client.investment.total > 0 && !noPay && proposal?.status !== "sent";
  const toReview = plan.mockups.filter((m) => m.status === "shared");
  const soon = new Date(`${today}T12:00:00Z`); soon.setUTCDate(soon.getUTCDate() + 14);
  const myTasks = open.includes("checklist") ? plan.tasks.filter((t) => t.owner !== "us" && !t.done && t.due && t.due <= soon.toISOString().slice(0, 10)) : [];

  const needs: { label: string; detail?: string; href: string; cta: string }[] = [];
  if (proposalOpen && proposal) needs.push({ label: "Review your proposal", detail: proposal.expires ? `Good through ${longDate(proposal.expires)}` : proposal.options.length > 1 ? `${proposal.options.length} options prepared for you` : "Everything we will create together, and the investment", href: `${base}/proposal`, cta: "Review" });
  if (!proposalOpen) for (const a of toSign) needs.push({ label: `Sign your agreement`, detail: a.title, href: `${base}/agreements/${a.id}`, cta: "Read and sign" });
  if (hasInvestment && client.investment.retainer > 0 && paid < client.investment.retainer && !pendingZelle.length) needs.push({ label: `Reserve your date with your ${money(client.investment.retainer)} retainer`, href: "#pay", cta: "Pay" });
  if (open.includes("mockups") && toReview.length) needs.push({ label: toReview.length === 1 ? "A mockup is ready for you" : `${toReview.length} mockups are ready for you`, detail: toReview.map((m) => m.title).slice(0, 3).join(", "), href: `${base}/suite/mockups`, cta: "See them" });
  if (!plan.briefSubmittedAt) needs.push({ label: "Share your vision", detail: "Your colors, inspiration, and must-haves", href: `${base}/suite/design`, cta: plan.palette.length || plan.inspiration.length ? "Continue" : "Begin" });
  for (const t of myTasks.slice(0, 2)) needs.push({ label: t.title, detail: `Due ${shortDate(t.due)}`, href: `${base}/suite/checklist`, cta: "Open" });

  const stat = (m: ModuleId): [string, boolean?] => {
    switch (m) {
      case "design": return [plan.briefSubmittedAt ? `${plan.palette.length} colors · ${plan.inspiration.length} pinned` : "Waiting for your vision", !plan.briefSubmittedAt];
      case "mockups": { const a = plan.mockups.filter((x) => x.status === "approved").length; return toReview.length ? [`${toReview.length} ready for you`, true] : plan.mockups.length ? [`${a} of ${plan.mockups.length} approved`] : ["Coming soon"]; }
      case "budget": return b.amount ? [`${money(b.spent)} of ${money(b.amount)} spent`] : ["Being set up"];
      case "tables": return [plan.tables.length ? `${plan.tables.length} tables designed` : "Coming soon"];
      case "timeline": return [plan.timeline.length ? `${plan.timeline.length} moments planned` : "Coming soon"];
      case "vendors": return [plan.vendors.length ? `${plan.vendors.length} vendors` : "Add your vendors"];
      case "checklist": { const done = plan.tasks.filter((t) => t.done).length; return [plan.tasks.length ? `${done} of ${plan.tasks.length} done` : "Coming soon"]; }
    }
  };
  const tiles: ModuleId[] = [...new Set<ModuleId>(["design", ...included])];
  const update = plan.updates[0];
  const meta = [d.date ? longDate(d.date) : "", d.venue, d.guests ? `${d.guests} guests` : ""].filter(Boolean).join("  ·  ");

  return (
    <div className="st">
      <SuiteTop nav={suite.nav} current={base} title={suite.title} brand={settings.brandName} />

      <section className={`st-hero ${d.cover ? "" : "plain"}`}>
        {d.cover && <div className="bg" style={{ backgroundImage: `url("${d.cover}")` }} aria-hidden="true" />}
        <div className="shade" aria-hidden="true" />
        <div className="st-wrap st-hero-in">
          <p className="st-eyebrow">{booked ? `The ${d.type ? d.type.toLowerCase() : "celebration"} of` : `Prepared for`}</p>
          <h1 className="st-display">{suite.title}</h1>
          {meta && <p className="meta">{meta}</p>}
          <p className="welcome">{d.welcome || (booked ? `Welcome back, ${first}. Every detail of your day lives here, from the first mockup to the final centerpiece.` : `Welcome, ${first}. We are honored you are considering us. Your proposal and a place to begin sharing your vision are waiting for you below.`)}</p>
          {days !== null && days >= 0 && <div className="st-count"><b>{days === 0 ? "Today" : days}</b><span>{days === 0 ? "is the day" : days === 1 ? "day to go" : "days to go"}</span></div>}
          {plan.palette.length > 0 && <div className="st-chips" aria-label="Your palette">{plan.palette.map((s) => <i key={s.id} title={s.name} style={{ background: swatchColor(s.hex) }} />)}</div>}
        </div>
      </section>

      <div className="st-wrap">
        <div className="st-needs">
          <div className="st-needs-head">
            <h2>{needs.length ? (needs.length === 1 ? "One thing for you" : "A few things for you") : `Everything is in hand, ${first}`}</h2>
            <span className="st-eyebrow">{needs.length ? "Waiting on you" : "Nothing waiting"}</span>
          </div>
          {paidBanner && <div className="st-calm">Thank you. Your payment was received.</div>}
          {needs.length === 0 && !paidBanner && <p className="st-calm" style={{ margin: 0 }}>We will let you know here the moment something is ready for you.</p>}
          {needs.map((n, i) => (
            <div key={i} className="st-need">
              <div><strong>{n.label}</strong>{n.detail && <span>{n.detail}</span>}</div>
              <a className={`st-btn sm ${i === 0 ? "solid" : ""}`} href={n.href}>{n.cta}</a>
            </div>
          ))}
        </div>
      </div>

      {update && (
        <section className="st-section" style={{ paddingBottom: 0 }}>
          <div className="st-wrap">
            <div className={`st-update ${update.image ? "" : "noimg"}`}>
              {update.image && <img src={update.image} alt="" />}
              <div className="txt">
                <span className="st-eyebrow">Latest from us · {shortDate(update.at)}</span>
                <p>{update.text}</p>
                {plan.updates.length > 1 && <details><summary className="st-link" style={{ cursor: "pointer", listStyle: "none" }}>Earlier notes</summary><div className="stack" style={{ gap: 12, marginTop: 12 }}>{plan.updates.slice(1, 8).map((u) => <div key={u.id} className="small"><span className="st-muted">{shortDate(u.at)}</span><br />{u.text}</div>)}</div></details>}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="st-section">
        <div className="st-wrap">
          <div className="st-head">
            <span className="st-eyebrow">Your suite</span>
            <h2>{booked ? "Everything for your day" : "Begin with your vision"}</h2>
            <p>{booked ? "Each part of your planning, gathered in one quiet place." : "Your Design Studio is open now. The rest of your suite opens the moment you accept your proposal."}</p>
          </div>
          <div className="st-tiles">
            {tiles.map((m, i) => {
              const isOpen = open.includes(m);
              const [s, hot] = stat(m);
              const inner = (<>
                <span className="n">{NUM[i]}</span>
                <h3>{MODULE[m].label}</h3>
                <p>{MODULE[m].blurb}</p>
                <span className={`stat ${hot ? "hot" : ""}`}>{isOpen ? s : "Opens when you book"}</span>
                {isOpen && <span className="arrow" aria-hidden="true">&rarr;</span>}
              </>);
              return isOpen ? <Link key={m} href={`${base}/suite/${m}`} className="st-tile">{inner}</Link> : <div key={m} className="st-tile locked">{inner}</div>;
            })}
          </div>
        </div>
      </section>

      {open.includes("budget") && b.amount > 0 && (
        <section className="st-section cream">
          <div className="st-wrap">
            <div className="st-head">
              <span className="st-eyebrow">{plan.budget.label || "Your budget"}</span>
              <h2>Where every dollar goes</h2>
              {plan.budget.note && <p>{plan.budget.note}</p>}
            </div>
            <div className="st-money">
              <div><div className="k">Budget</div><div className="v">{money(b.amount)}</div></div>
              <div><div className="k">Spent</div><div className="v">{money(b.spent)}</div></div>
              <div><div className="k">Planned</div><div className="v">{money(b.planned)}</div></div>
              <div><div className="k">Remaining</div><div className={`v ${b.remaining < 0 ? "neg" : ""}`}>{money(b.remaining)}</div></div>
            </div>
            <div className="st-bar" aria-hidden="true"><span style={{ width: `${b.pct}%` }} /><i style={{ width: `${b.plannedPct}%` }} /></div>
            <p style={{ textAlign: "center", marginTop: 26 }}><Link className="st-btn" href={`${base}/suite/budget`}>See every purchase</Link></p>
          </div>
        </section>
      )}

      {booked && (
        <section className="st-section">
          <div className="st-wrap">
            <div className="st-head">
              <span className="st-eyebrow">Add to your event</span>
              <h2>Something more in mind?</h2>
              <p>Choose a service, or describe what you are dreaming of. We will reply with the details and price.</p>
            </div>
            <SuiteRequests offers={offers.map((o) => ({ id: o.id, name: o.name, description: o.description, price: priceLabel(o.price, o.unit) }))} initial={plan.requests} />
          </div>
        </section>
      )}

      {hasInvestment && (
        <section className="st-section cream" id="investment">
          <div className="st-wrap">
            <div className="st-head">
              <span className="st-eyebrow">Your investment</span>
              <h2>Clear numbers, nothing hidden</h2>
              {proposal?.status === "accepted" && <p><Link className="st-link" href={`${base}/proposal`}>View your accepted proposal</Link></p>}
            </div>
            <div className="st-invest">
              <div>
                <ul>
                  {client.investment.lineItems.map((l, i) => <li key={i}><span>{l.label}</span><strong>{money(l.amount)}</strong></li>)}
                  <li style={{ borderBottom: 0, alignItems: "baseline" }}><span className="k">Total</span><span className="big">{money(client.investment.total)}</span></li>
                </ul>
                {client.investment.note && <p className="st-muted small">{client.investment.note}</p>}
              </div>
              <div className="dark">
                <ul>
                  {client.investment.retainer > 0 && <li><span>Retainer</span><strong>{money(client.investment.retainer)}</strong></li>}
                  <li><span>Paid so far</span><strong>{money(paid)}</strong></li>
                  <li style={{ borderBottom: 0, alignItems: "baseline" }}><span className="k">Remaining</span><span className="big">{money(owe)}</span></li>
                </ul>
                <a className="st-btn gold" href="#pay" style={{ width: "100%", marginTop: 18 }}>{owe > 0 ? "Make a payment" : "Paid in full. Thank you"}</a>
                {client.payments.length > 0 && <p style={{ marginTop: 16, textAlign: "center" }}><Link href={`${base}/receipts`} style={{ color: "#e3c98f" }}>Your receipts</Link></p>}
              </div>
            </div>
          </div>
          <div className="st-pay">
            <AddOnsAndPay client={pub} addOns={[]} paid={paid} paidBanner={paidBanner} canceled={canceled} paymentsOn={!!process.env.STRIPE_SECRET_KEY} beforeYouBook={settings.beforeYouBook} email={settings.email} zelle={settings.zelle} zelleName={settings.zelleName} pendingZelle={pendingZelle} zelleOnly />
          </div>
        </section>
      )}

      {client.nextSteps.length > 0 && !booked && (
        <section className="st-section">
          <div className="st-narrow">
            <div className="st-head">
              <span className="st-eyebrow">How we begin</span>
              <h2>From yes to your day</h2>
            </div>
            {client.nextSteps.map((s, i) => (
              <div key={i} className="st-task"><span className="st-display" style={{ fontSize: "1.6rem", color: "var(--st-gold)", width: 40 }}>{i + 1}</span><span className="what">{s}</span></div>
            ))}
          </div>
        </section>
      )}

      <footer className="st-foot">
        <div className="st-wrap stack" style={{ gap: 8, alignItems: "center" }}>
          <span className="st-display">{settings.brandName}</span>
          <span className="small">Questions at any time{settings.email ? <>: <a href={`mailto:${settings.email}`}>{settings.email}</a></> : ""}{settings.phone ? ` · ${settings.phone}` : ""}</span>
          {d.coordinator && <span className="small">Your coordinator: {d.coordinator}{d.coordinatorContact ? ` · ${d.coordinatorContact}` : ""}</span>}
        </div>
      </footer>
    </div>
  );
}

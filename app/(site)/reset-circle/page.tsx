import Link from "next/link";
import { getCatalog } from "@/lib/data";
import { shortDate } from "@/lib/format";
import type { LibraryItem } from "@/lib/types";
import { listEvents } from "@/lib/events";
import { eventOpen, tierPrice, usd, type EventOffer } from "@/lib/event-def";
import CircleSignup from "@/components/site/CircleSignup";
import "@/components/site/circle.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "The Reset Circle",
  description: "The Reset Circle, presented by Build & Bloom Collective x Peace on the Pond: monthly gatherings and seasonal retreats for people who carry a lot.",
};

/** "Pay what you can, from $10" when an event has several prices, otherwise its one price */
function priceLabel(e: EventOffer) {
  const prices = e.tiers.filter((t) => t.active !== false).map((t) => tierPrice(t));
  if (!prices.length) return "";
  const lo = Math.min(...prices), hi = Math.max(...prices);
  return lo === hi ? usd(lo) : `Pay what you can · ${usd(lo)} to ${usd(hi)}`;
}
const kindOf = (e: EventOffer) => (/retreat/i.test(`${e.headline} ${e.name}`) ? "Retreat" : "Class");
const firstSentences = (s: string, n = 2) => (s.match(/[^.!?]+[.!?]+/g) ?? [s]).slice(0, n).join(" ").trim();

function Item({ l }: { l: LibraryItem }) {
  return (
    <article className="card lib-card">
      <span className={`tag ${l.kind === "workshop" ? "rust" : ""}`} style={{ alignSelf: "flex-start" }}>
        {l.kind === "workshop" ? "Workshop" : l.kind === "product" ? "Digital product" : "Resource"}
      </span>
      <h3 style={{ fontSize: "1.1rem" }}>{l.title}</h3>
      {l.date && <p className="small muted">{shortDate(l.date)}</p>}
      <p className="small">{l.description}</p>
      <div className="foot">
        <span className="small"><strong>{l.priceLabel}</strong></span>
        {l.url && <a className="btn btn-dark btn-sm" href={l.url} target="_blank" rel="noopener noreferrer">{l.kind === "workshop" ? "Details" : "Get it"}</a>}
      </div>
    </article>
  );
}

const FAQ: [string, string][] = [
  ["Who is the Reset Circle for?", "People who carry a lot: at work, at home, and for everyone around them. If you are tired of running on empty and want a place to slow down with others who get it, you belong here."],
  ["Do I need any experience?", "No. Every gathering is guided from start to finish, and you can go at your own pace. Rest whenever you need to."],
  ["Can I come alone?", "Yes, and many people do. The circle is designed so you leave knowing a few more faces than when you arrived."],
  ["Where are gatherings held?", "Many are at Peace on the Pond, a 10-acre estate, and others take us out into the city and outdoors: an evening at a jazz club, a hike when it's warm. Each event lists its location."],
  ["What does it cost?", "Monthly gatherings are low cost, and some are pay what you can. Retreats are full-day experiences with meals and take-home gifts. Prices are on each event."],
];

export default async function ResetCircle() {
  const catalog = await getCatalog();
  const items = catalog.library.filter((l) => l.active && l.showOnSite);
  const today = new Date().toISOString().slice(0, 10);
  const upcomingWorkshops = items
    .filter((l) => l.kind === "workshop" && (!l.date || l.date >= today) && l.url !== "/workshops" && l.url !== "/reset-circle")
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const products = items.filter((l) => l.kind !== "workshop");
  // Public events with registration on this site, soonest first
  const live = (await listEvents()).filter((e) => e.open && eventOpen(e)).sort((a, b) => a.endsAt.localeCompare(b.endsAt));

  return (
    <>
      <section className="page-hero circle-hero">
        <div className="wrap circle-hero-grid">
          <div>
          <p className="eyebrow">Build &amp; Bloom Collective x Peace on the Pond present</p>
          <h1 style={{ marginTop: 16 }}>
            The Reset <span className="ink">Circle</span>
          </h1>
          <span className="rule" aria-hidden="true" />
          <p className="lede">A community for people who carry a lot. Monthly gatherings and seasonal retreats to slow down, reconnect, and remember who you are, together.</p>
          <div className="row" style={{ gap: 12, marginTop: 8, flexWrap: "wrap" }}>
            <a className="btn btn-dark" href="#gatherings">See upcoming gatherings</a>
            <a className="btn btn-ghost" href="#join">Join free</a>
          </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="circle-hero-img" src="/events/reset-circle.jpg" alt="Hands passing a ball of golden yarn during a Reset Circle gathering" width={1800} height={900} />
        </div>
      </section>

      <section className="section" id="gatherings">
        <div className="wrap stack" style={{ gap: 28 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">Upcoming</p>
            <h2 style={{ margin: 0 }}>Gatherings &amp; retreats</h2>
          </div>
          {live.length > 0 ? (
            <div className="circle-events">
              {live.map((e) => (
                <article key={e.slug} className="card circle-event">
                  <span className={`tag ${kindOf(e) === "Retreat" ? "rust" : ""}`} style={{ alignSelf: "flex-start" }}>{kindOf(e)}</span>
                  <h3>{e.headline || e.name}</h3>
                  {e.details && <p className="small circle-when">{e.details}</p>}
                  <p className="small">{firstSentences(e.intro.replace(/^Build & Bloom Collective x Peace on the Pond present[^.]*\.\s*/, ""))}</p>
                  <div className="foot">
                    <span className="small"><strong>{priceLabel(e)}</strong></span>
                    <a className="btn btn-dark btn-sm" href={`/event/${e.slug}`}>Save my seat</a>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="muted">The next gathering is being planned now. <a href="#join">Join the Reset Circle</a> to hear about it first.</p>
          )}
          {upcomingWorkshops.length > 0 && <div className="grid-3">{upcomingWorkshops.map((l) => <Item key={l.id} l={l} />)}</div>}
        </div>
      </section>

      <section className="section circle-how">
        <div className="wrap stack" style={{ gap: 28 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">How it works</p>
            <h2 style={{ margin: 0 }}>Come once, or come every month</h2>
          </div>
          <div className="grid-3">
            <div className="card stack" style={{ gap: 8 }}><span className="circle-num">01</span><h3>Monthly gatherings</h3><p className="small" style={{ margin: 0 }}>A few hours to breathe, reflect, and connect. Low cost, and some are pay what you can, so cost is never the reason you miss out.</p></div>
            <div className="card stack" style={{ gap: 8 }}><span className="circle-num">02</span><h3>Seasonal retreats</h3><p className="small" style={{ margin: 0 }}>Full days set aside for you, with guided practices, a meal, and gifts to take home. The deepest reset we offer.</p></div>
            <div className="card stack" style={{ gap: 8 }}><span className="circle-num">03</span><h3>Always somewhere new</h3><p className="small" style={{ margin: 0 }}>Peace on the Pond is our home, and we also gather out in the world: a night of live jazz, a trail when the weather is warm.</p></div>
          </div>
        </div>
      </section>

      <section className="cta-band" id="join">
        <div className="wrap circle-join">
          <div className="stack" style={{ gap: 12 }}>
            <h2>Join the Reset Circle</h2>
            <p style={{ margin: 0 }}>It&rsquo;s free. Members get first word on new gatherings and early prices, the Reset Circle calendar for your phone, and reset tools to use anytime.</p>
            <p className="small" style={{ margin: 0, opacity: 0.85 }}>Already a member? <a href="/reset-circle/members" style={{ color: "inherit" }}>Open your members page</a>.</p>
          </div>
          <CircleSignup />
        </div>
      </section>

      <section className="section">
        <div className="wrap stack" style={{ gap: 20, maxWidth: 820 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">Questions</p>
            <h2 style={{ margin: 0 }}>Good to know</h2>
          </div>
          {FAQ.map(([q, a]) => (
            <details key={q} className="circle-faq">
              <summary>{q}</summary>
              <p className="small" style={{ margin: "10px 0 0" }}>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {products.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="wrap stack" style={{ gap: 20 }}>
            <h3>Take the reset home</h3>
            <div className="grid-3">{products.map((l) => <Item key={l.id} l={l} />)}</div>
          </div>
        </section>
      )}

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="card row between" style={{ gap: 16, flexWrap: "wrap" }}>
            <div className="stack" style={{ gap: 4 }}>
              <strong>Planning a workshop or gathering for your team or organization?</strong>
              <span className="small muted">We design custom trainings and intentional gatherings for universities, nonprofits, practices, and community organizations.</span>
            </div>
            <Link className="btn btn-dark btn-sm" href="/contact?interest=workshops">Plan something with us</Link>
          </div>
        </div>
      </section>
    </>
  );
}

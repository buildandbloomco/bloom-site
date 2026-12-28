import { currentMember, circleEvents } from "@/lib/circle";
import { GUIDES } from "@/lib/guides";
import { firstName } from "@/lib/format";
import { siteOrigin } from "@/lib/http";
import { unsubToken } from "@/lib/email";
import { tierPrice, usd, type EventOffer } from "@/lib/event-def";
import CircleSignup from "@/components/site/CircleSignup";
import CircleLinkRequest from "@/components/site/CircleLinkRequest";
import BoxBreath from "@/components/site/BoxBreath";
import BloomCheckLite from "@/components/site/BloomCheckLite";
import "@/components/site/circle.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reset Circle members", robots: { index: false, follow: false } };

const priceLabel = (e: EventOffer) => {
  const p = e.tiers.filter((t) => t.active !== false).map((t) => tierPrice(t));
  if (!p.length) return "";
  const lo = Math.min(...p), hi = Math.max(...p);
  return lo === hi ? usd(lo) : `Pay what you can · ${usd(lo)} to ${usd(hi)}`;
};
const longDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

export default async function Members({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const [{ link }, member] = await Promise.all([searchParams, currentMember()]);

  if (!member) {
    return (
      <section className="section">
        <div className="wrap stack" style={{ gap: 28, maxWidth: 760 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">The Reset Circle</p>
            <h1 style={{ margin: 0 }}>Members page</h1>
            {link === "expired" && <p className="small" role="alert" style={{ color: "var(--rust-dark)" }}>That link didn&rsquo;t work. Enter your email below and we&rsquo;ll send a fresh one.</p>}
            <p className="muted">Joining is free. Members get first word on new gatherings, the Reset Circle calendar, and reset tools to use anytime.</p>
          </div>
          <div className="card cta-band" style={{ borderRadius: 18 }}><CircleSignup /></div>
          <div className="card stack" style={{ gap: 10 }}>
            <strong>Already a member?</strong>
            <CircleLinkRequest />
          </div>
        </div>
      </section>
    );
  }

  const [events, origin] = await Promise.all([circleEvents(), siteOrigin()]);
  const feed = `${origin.replace(/^https?:/, "webcal:")}/api/circle/calendar.ics`;
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(feed)}`;
  const freeGuides = GUIDES.filter((g) => g.price === 0 && g.slug !== "client-guidebook");

  return (
    <>
      <section className="page-hero circle-hero">
        <div className="wrap">
          <p className="eyebrow">The Reset Circle · Members</p>
          <h1 style={{ marginTop: 16 }}>Welcome back, <span className="ink">{firstName(member.name) || "friend"}</span></h1>
          <span className="rule" aria-hidden="true" />
          <p className="lede">Your home base for the Reset Circle: what&rsquo;s coming up, a calendar for your phone, and a few tools to reset anytime.</p>
        </div>
      </section>

      <section className="section" id="gatherings">
        <div className="wrap stack" style={{ gap: 24 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">Coming up</p>
            <h2 style={{ margin: 0 }}>Upcoming gatherings</h2>
          </div>
          {events.length ? (
            <div className="circle-events">
              {events.map((e) => (
                <article key={e.slug} className="card circle-event">
                  {e.when && <span className="tag" style={{ alignSelf: "flex-start" }}>{longDay(e.when.date)}</span>}
                  <h3>{e.headline || e.name}</h3>
                  {e.details && <p className="small circle-when">{e.details}</p>}
                  <div className="foot">
                    <span className="small"><strong>{priceLabel(e)}</strong></span>
                    <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      {e.when && <a className="btn btn-ghost btn-sm" href={`/api/circle/ics?slug=${e.slug}`}>Add to my calendar</a>}
                      <a className="btn btn-dark btn-sm" href={`/event/${e.slug}`}>Save my seat</a>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          ) : <p className="muted">The next gathering is being planned now. You&rsquo;ll get an email as soon as it&rsquo;s announced.</p>}

          <div className="card circle-cal">
            <div className="stack" style={{ gap: 6 }}>
              <strong>Get the Reset Circle calendar on your phone</strong>
              <span className="small muted">Subscribe once, and every new gathering shows up in your calendar on its own.</span>
            </div>
            <span className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <a className="btn btn-dark btn-sm" href={feed}>iPhone or Mac</a>
              <a className="btn btn-ghost btn-sm" href={google} target="_blank" rel="noopener noreferrer">Google Calendar</a>
            </span>
          </div>
        </div>
      </section>

      <section className="section circle-how">
        <div className="wrap stack" style={{ gap: 24 }}>
          <div className="section-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">Reset tools</p>
            <h2 style={{ margin: 0 }}>For the days in between</h2>
          </div>
          <div className="circle-tools">
            <div className="card stack" style={{ gap: 12 }}>
              <h3>Box breathing</h3>
              <p className="small" style={{ margin: 0 }}>A calming breath for when your mind is racing. Follow the square.</p>
              <BoxBreath />
            </div>
            <div className="card stack" style={{ gap: 12 }}>
              <h3>The Bloom Check</h3>
              <p className="small" style={{ margin: 0 }}>Take an honest look at where you are, and find the one area that needs you most.</p>
              <BloomCheckLite />
            </div>
          </div>
          {freeGuides.length > 0 && (
            <div className="stack" style={{ gap: 12 }}>
              <h3>Free guides</h3>
              <div className="grid-3">
                {freeGuides.map((g) => (
                  <a key={g.slug} href={`/guides/${g.slug}`} className="card lib-card" style={{ textDecoration: "none", color: "inherit" }}>
                    <span className="tag" style={{ alignSelf: "flex-start" }}>Free guide</span>
                    <h3 style={{ fontSize: "1.1rem" }}>{g.title}</h3>
                    <span className="small" style={{ color: "var(--rust)" }}>Get the guide &rarr;</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <p className="small muted" style={{ margin: 0 }}>Signed in as {member.email}. Want fewer emails? <a href={`/unsubscribe?t=${encodeURIComponent(unsubToken(member.email))}`}>Unsubscribe from updates</a>. Your members page stays open either way.</p>
        </div>
      </section>
    </>
  );
}

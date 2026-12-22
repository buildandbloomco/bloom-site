import { isExternal } from "@/lib/booking";
import Link from "next/link";

type Item = [string, string];
/** The main menu: a few top links, with related pages grouped under a short menu */
export const NAV_GROUPS: { label: string; href?: string; items?: Item[] }[] = [
  { label: "About", href: "/about" },
  { label: "Work With Us", items: [["Services", "/services"], ["Systems", "/systems"], ["Sustained Healer Masterclass", "/masterclass"]] },
  { label: "Learn", items: [["Courses", "/courses"], ["Shop", "/shop"], ["Free guides & tools", "/guides"], ["Wellness Library", "/wellness-library"]] },
  { label: "Reset Circle", href: "/reset-circle" },
];
/** Every page in the menu, flat (kept for anything that lists them) */
export const NAV: Item[] = NAV_GROUPS.flatMap((g) => (g.href ? [[g.label, g.href] as Item] : g.items ?? []));

export default function SiteHeader({ bookingUrl }: { bookingUrl: string }) {
  const ext = isExternal(bookingUrl) ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="brandmark" aria-label="Build & Bloom Collective home">
          <img src="/logo.png" alt="" />
          <span>BUILD &amp; BLOOM COLLECTIVE</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          {NAV_GROUPS.map((g) => g.href ? (
            <Link key={g.label} href={g.href} className="link">{g.label}</Link>
          ) : (
            <div key={g.label} className="nav-drop">
              <button type="button" className="link nav-drop-btn" aria-haspopup="true">{g.label}<span aria-hidden="true" className="nav-caret">▾</span></button>
              <div className="nav-drop-menu">
                {g.items!.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
              </div>
            </div>
          ))}
          <span className="nav-end">
            <Link href="/portal" className="nav-login">Log in</Link>
            <a href={bookingUrl} className="btn btn-primary btn-sm" {...ext}>Book a consult</a>
          </span>
        </nav>
        <details className="mobile-nav">
          <summary className="btn btn-ghost btn-sm" aria-label="Menu">Menu</summary>
          <div className="panel-menu">
            <Link href="/">Home</Link>
            {NAV_GROUPS.map((g) => g.href ? <Link key={g.label} href={g.href}>{g.label}</Link> : (
              <div key={g.label} className="panel-group">
                <span className="panel-head">{g.label}</span>
                {g.items!.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}
              </div>
            ))}
            <Link href="/contact">Contact</Link>
            <Link href="/portal">Client portal log in</Link>
            <a href={bookingUrl} className="btn btn-primary btn-sm" {...ext} style={{ marginTop: 8, color: "var(--ivory)" }}>Book a consult</a>
          </div>
        </details>
      </div>
    </header>
  );
}

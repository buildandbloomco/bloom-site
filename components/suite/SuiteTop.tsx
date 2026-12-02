import Link from "next/link";
import SuiteSignOut from "./SuiteSignOut";

/** The event suite header: brand, their names, and the parts of the suite they can open */
export default function SuiteTop({ nav, current, title, brand }: { nav: [string, string][]; current: string; title: string; brand: string }) {
  return (
    <header className="st-top">
      <div className="st-wrap">
        <div className="st-top-row">
          <Link href={nav[0][1]} className="st-brand"><img src="/logo.png" alt="" /><span>{brand}</span></Link>
          <Link href={nav[0][1]} className="st-name">{title}</Link>
          <SuiteSignOut />
        </div>
        <nav className="st-nav" aria-label="Your event">
          {nav.map(([label, href]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}>{label}</Link>)}
        </nav>
      </div>
    </header>
  );
}

import "@/components/receipt.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentClient, portalFallback } from "@/lib/auth";
import { receiptNumber } from "@/lib/receipts";
import { money, shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your receipts", robots: { index: false, follow: false } };

export default async function Receipts({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const client = await currentClient();
  if (!client || client.slug !== slug || client.status === "archived") redirect(await portalFallback(slug, `/receipts`));
  const list = [...client.payments].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="rc-page">
      <div className="rc-tools"><Link href={`/p/${slug}`}>&larr; Back to your portal</Link></div>
      <div className="rc-list">
        <h1>Your receipts</h1>
        {list.length === 0 && <p style={{ color: "#8a786c" }}>Receipts appear here after each payment is received.</p>}
        {list.map((p) => (
          <Link key={p.id} href={`/p/${slug}/receipts/${p.id}`} className="rc-row">
            <span><strong>{p.description}</strong><br /><span className="muted">{shortDate(p.date)} · {p.method} · No. {receiptNumber(p)}</span></span>
            <strong>{money(p.amount)}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}

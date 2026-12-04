import "@/components/receipt.css";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentClient, portalFallback } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { receiptFor } from "@/lib/receipts";
import { money, shortDate } from "@/lib/format";
import PrintButton from "@/components/receipt/PrintReceipt";

export const dynamic = "force-dynamic";
export const metadata = { title: "Receipt", robots: { index: false, follow: false } };

export default async function ReceiptPage({ params }: { params: Promise<{ slug: string; pid: string }> }) {
  const { slug, pid } = await params;
  const client = await currentClient();
  if (!client || client.slug !== slug || client.status === "archived") redirect(await portalFallback(slug, `/receipts/${pid}`));
  const r = await receiptFor(client, pid);
  if (!r) notFound();
  const s = await getSettings();
  const first = (client.contactName || client.name).split(" ")[0];
  const pkg = r.payment.kind !== "addon" && r.total > 0;
  return (
    <div className="rc-page">
      <div className="rc-tools">
        <Link href={`/p/${slug}/receipts`}>&larr; All receipts</Link>
        <PrintButton />
      </div>
      <article className="rc">
        <div className="rc-head">
          <div className="rc-brand"><img src="/logo.png" alt="" /><span>{s.brandName}</span></div>
          <div className="rc-title">
            <h1>Receipt</h1>
            <div className="no">No. {r.number}</div>
          </div>
        </div>
        <div className="rc-rule" />
        <div className="rc-meta">
          <div><div className="k">Received from</div><div className="v">{r.billedTo}{r.contact && r.contact !== r.billedTo ? <><br /><span style={{ color: "#8a786c" }}>{r.contact}</span></> : null}</div></div>
          <div><div className="k">Date paid</div><div className="v">{shortDate(r.payment.date)}</div></div>
          <div><div className="k">Paid by</div><div className="v">{r.payment.method}</div></div>
        </div>
        <div className="rc-amount">
          <div className="what">{r.payment.description}<span>{r.forWhat}</span></div>
          <div className="big">{money(r.payment.amount)}</div>
        </div>
        {pkg && (
          <>
            <div className="k" style={{ fontSize: "0.66rem", letterSpacing: "0.26em", textTransform: "uppercase", fontWeight: 600, color: "#8a786c", marginBottom: 6 }}>Your account</div>
            <ul className="rc-lines">
              <li><span>Total investment</span><span>{money(r.total)}</span></li>
              <li><span>Paid to date, including this payment</span><span>{money(r.paidToDate)}</span></li>
              <li className="total"><span>Remaining balance</span><span>{money(r.balance)}</span></li>
            </ul>
          </>
        )}
        <span className="rc-paid">Paid · Thank you</span>
        <p className="rc-thanks">Thank you, {first}. We are so glad to be part of this.</p>
        <div className="rc-foot">
          <span>{s.brandName}{s.location ? ` · ${s.location}` : ""}</span>
          <span>{[s.email, s.phone].filter(Boolean).join(" · ")}</span>
        </div>
      </article>
    </div>
  );
}

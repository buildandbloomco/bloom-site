"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AcceptProposal({ options, preselect, zelle }: { options: { id: string; name: string; total: number; retainer: number; balanceDue?: string }[]; preselect: string; zelle?: { to: string; name: string; balanceDue: string } | null }) {
  const router = useRouter();
  const [pick, setPick] = useState(preselect);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [agree, setAgree] = useState(false);
  const [payAgree, setPayAgree] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = options.find((o) => o.id === pick);
  const dep = chosen && chosen.retainer > 0 && chosen.retainer < chosen.total ? chosen.retainer : 0;
  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) { setMsg("Choose an option first."); return; }
    setBusy(true); setMsg("");
    const res = await fetch("/api/portal/proposal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ optionId: chosen.id, total: chosen.total, name, title, agree, payAgree }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg(j.error || "Something went wrong. Please try again."); return; }
    router.refresh();
  }
  return (
    <form className="card stack no-print" style={{ gap: 14 }} onSubmit={go} id="accept">
      <h3 style={{ margin: 0 }}>Accept this proposal</h3>
      {options.length > 1 && (
        <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
          <legend className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Which option would you like?</legend>
          {options.map((o) => (
            <label key={o.id} className="row" style={{ gap: 8 }}>
              <input type="radio" name="opt" style={{ width: "auto" }} checked={pick === o.id} onChange={() => setPick(o.id)} />
              <span><strong>{o.name}</strong> · ${o.total.toLocaleString("en-US")}</span>
            </label>
          ))}
        </fieldset>
      )}
      {zelle && (
        <div className="stack" style={{ gap: 8, background: "var(--cream, #f6f0e6)", padding: "16px 18px", borderRadius: 10 }}>
          <strong>How payment works</strong>
          {dep > 0
            ? <span className="small">Your <strong>${dep.toLocaleString("en-US")}</strong> retainer is due now, when you accept and sign your agreement. It reserves your date and begins the design work. The remaining <strong>${((chosen?.total ?? 0) - dep).toLocaleString("en-US")}</strong> is due {chosen?.balanceDue || zelle.balanceDue || "no later than 30 days before your event"}.</span>
            : <span className="small">Your fee of <strong>${(chosen?.total ?? 0).toLocaleString("en-US")}</strong> is due in full now, when you accept and sign your agreement. Your payment reserves your date and lets us begin designing and purchasing right away.</span>}
          <span className="small">All payments are made by <strong>Zelle</strong>{zelle.to ? <> to <strong>{zelle.to}</strong>{zelle.name ? ` (${zelle.name})` : ""}, with your name in the memo</> : ""}. We use Zelle so that every dollar goes toward your event and design budget instead of card processing fees.</span>
          {dep > 0
            ? <span className="small muted">If you cancel, the retainer is non-refundable, and amounts already spent from your decor budget are non-refundable, though anything already purchased is yours to keep. Your agreement has the full terms.</span>
            : <span className="small muted">If you cancel, the design, sourcing, and project management fee is non-refundable, and amounts already spent from your decor budget are non-refundable, though anything already purchased is yours to keep. The rest of what you paid is refunded. If you cancel within 30 days of the event, the full fee is due. Your agreement has the full terms.</span>}
          <label className="row" style={{ gap: 8, alignItems: "flex-start" }}>
            <input type="checkbox" checked={payAgree} onChange={(e) => setPayAgree(e.target.checked)} style={{ width: "auto", marginTop: 4 }} />
            <span>{dep > 0 ? `I agree to pay my $${dep.toLocaleString("en-US")} retainer by Zelle now, and the balance by Zelle when it is due.` : `I agree to pay the full $${(chosen?.total ?? 0).toLocaleString("en-US")} by Zelle now.`}</span>
          </label>
        </div>
      )}
      <div className="grid-2" style={{ gap: 14 }}>
        <label>Your full name<input type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label>Your title <span className="hint">optional</span><input type="text" autoComplete="organization-title" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      </div>
      <label className="row" style={{ gap: 8, alignItems: "flex-start" }}>
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: "auto", marginTop: 4 }} />
        <span>I accept {chosen ? <strong>{chosen.name}</strong> : "this proposal"}{chosen ? ` at $${chosen.total.toLocaleString("en-US")}` : ""} and I am authorized to do so.</span>
      </label>
      <div className="row" style={{ gap: 12 }}>
        <button className="btn btn-primary" disabled={busy || !agree || (!!zelle && !payAgree) || !name.trim() || !chosen}>{busy ? "Saving..." : "Accept proposal"}</button>
        {msg && <span className="error-text" role="alert">{msg}</span>}
      </div>
      <p className="tiny muted" style={{ margin: 0 }}>Questions first? Reply to our email or book a call from your portal. {zelle ? "Next, you will sign your agreement and send your Zelle payment from your portal." : "Nothing is charged when you accept."}</p>
    </form>
  );
}

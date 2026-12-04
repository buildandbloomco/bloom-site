"use client";

import { useState } from "react";
import { fmtDue, parseSchedule, scheduleText, type Installment } from "@/lib/pricing";

const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** A payment plan typed one payment per line: "Retainer: 300: 2026-12-10" */
export default function ScheduleField({ value, total, onChange }: { value: Installment[] | undefined; total: number; onChange: (s: Installment[]) => void }) {
  const [text, setText] = useState(scheduleText(value));
  const plan = parseSchedule(text);
  const sum = Math.round(plan.reduce((t, x) => t + x.amount, 0) * 100) / 100;
  const off = plan.length > 0 && Math.abs(sum - total) > 0.005;
  return (
    <label>Payment plan <span className="hint">optional. One payment per line: label, amount, due date. The first is the retainer.</span>
      <textarea rows={Math.max(2, plan.length + 1)} value={text} placeholder={"Retainer: 300: 2026-12-10\nPayment 2: 325: 2027-01-10\nPayment 3: 325: 2027-02-10"}
        onChange={(e) => { setText(e.target.value); onChange(parseSchedule(e.target.value)); }} />
      {plan.length > 0 && (
        <span className="tiny" style={{ display: "block", marginTop: 4 }}>
          {plan.map((x) => `${money(x.amount)}${x.due ? ` on ${fmtDue(x.due)}` : ""}`).join(" · ")}
          {off ? <span className="error-text"> · Adds up to {money(sum)}, not the {money(total)} total</span> : <span className="muted"> · Adds up to the total</span>}
        </span>
      )}
    </label>
  );
}

// Shared by the portal (to show the summary) and the server (to charge). The server always recalculates.

export type PayOption = "retainer" | "next" | "balance" | "custom" | "addons";

export interface PayChoice {
  id: PayOption;
  label: string;
  detail: string;
  amount: number;
}

export interface Installment { label: string; amount: number; due: string }

export interface Investment {
  total: number;
  retainer: number;
  schedule?: Installment[];
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const fmtDue = (d: string) => (DATE.test(d) ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

/** "Retainer: 300: 2026-12-10" lines into a plan. Due date optional. */
export function parseSchedule(text: string): Installment[] {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const parts = l.split(/\s*[:|,]\s*/).filter(Boolean);
    const due = parts.length > 1 && DATE.test(parts[parts.length - 1]) ? parts.pop()! : "";
    const amt = parts.length > 1 ? Number(String(parts.pop()).replace(/[$,]/g, "")) : NaN;
    const label = parts.join(": ").trim();
    return label && Number.isFinite(amt) && amt > 0 ? { label: label.slice(0, 80), amount: Math.round(amt * 100) / 100, due } : null;
  }).filter((x): x is Installment => !!x).slice(0, 24);
}
export const scheduleText = (s?: Installment[]) => (s ?? []).map((x) => `${x.label}: ${x.amount}${x.due ? `: ${x.due}` : ""}`).join("\n");
export function cleanSchedule(v: unknown): Installment[] {
  return (Array.isArray(v) ? v : []).slice(0, 24).map((x) => ({
    label: String(x?.label ?? "").trim().slice(0, 80),
    amount: Math.max(0, Math.round((Number(x?.amount) || 0) * 100) / 100),
    due: DATE.test(String(x?.due ?? "")) ? String(x.due) : "",
  })).filter((x) => x.label && x.amount > 0);
}

/** Where they are in their plan: each payment marked paid or not, and the next one up */
export function planStatus(inv: Investment, paid: number) {
  const s = inv.schedule ?? [];
  let run = 0;
  const rows = s.map((x, i) => {
    const before = run; run = r2(run + x.amount);
    const done = paid >= run - 0.005;
    const left = done ? 0 : r2(Math.min(x.amount, run - Math.max(paid, before)));
    return { ...x, index: i, done, left };
  });
  return { rows, next: rows.find((x) => !x.done) ?? null };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function outstanding(inv: Investment, paid: number): number {
  return Math.max(0, r2((Number(inv.total) || 0) - paid));
}

export function payChoices(inv: Investment, paid: number): PayChoice[] {
  const out: PayChoice[] = [];
  const owe = outstanding(inv, paid);
  const plan = inv.schedule?.length ? planStatus(inv, paid) : null;
  if (plan?.next && plan.next.left > 0 && plan.next.left < owe) {
    const n = plan.next, of = plan.rows.length;
    out.push({ id: "next", label: n.index === 0 ? "Retainer to begin" : `Payment ${n.index + 1} of ${of}`, detail: `${n.label}${n.due ? `, due ${fmtDue(n.due)}` : ""}`, amount: n.left });
  }
  const retainerLeft = plan ? 0 : Math.max(0, r2((Number(inv.retainer) || 0) - paid));
  if (retainerLeft > 0 && retainerLeft < owe) {
    out.push({ id: "retainer", label: "Retainer to begin", detail: "Reserves your start date", amount: retainerLeft });
  }
  if (owe > 0) {
    out.push({ id: "balance", label: "Full remaining balance", detail: "Pay everything at once", amount: owe });
    out.push({ id: "custom", label: "Another amount", detail: "Put any amount toward your balance", amount: 0 });
  }
  out.push({ id: "addons", label: "Add-ons only", detail: "Just the add-ons you selected", amount: 0 });
  return out;
}

export interface ChargeLine {
  label: string;
  amount: number;
}

export function buildCharge(opts: {
  inv: Investment;
  paid: number;
  option: PayOption;
  customAmount?: number;
  addOns: { name: string; price: number | null }[];
  packageTitle?: string;
}): { lines: ChargeLine[]; total: number; error?: string } {
  const { inv, paid, option, addOns } = opts;
  const lines: ChargeLine[] = [];
  const owe = outstanding(inv, paid);
  const name = opts.packageTitle || "Your package";
  const choice = payChoices(inv, paid).find((c) => c.id === option);
  if (!choice) return { lines, total: 0, error: "That payment option is not available." };

  if (option === "retainer" || option === "next" || option === "balance") {
    lines.push({ label: `${name}: ${choice.label.toLowerCase()}`, amount: choice.amount });
  } else if (option === "custom") {
    const amt = r2(Number(opts.customAmount) || 0);
    if (amt < 1) return { lines, total: 0, error: "Enter an amount of at least $1." };
    if (amt > owe) return { lines, total: 0, error: `That is more than your remaining balance.` };
    lines.push({ label: `${name}: payment toward balance`, amount: amt });
  }
  for (const a of addOns) {
    if (typeof a.price === "number" && a.price > 0) lines.push({ label: `Add-on: ${a.name}`, amount: r2(a.price) });
  }
  const total = r2(lines.reduce((s, l) => s + l.amount, 0));
  if (total <= 0) return { lines, total, error: "Choose an amount or at least one priced add-on." };
  return { lines, total };
}

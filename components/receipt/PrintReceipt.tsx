"use client";

export default function PrintReceipt() {
  return <button type="button" className="rc-btn" onClick={() => window.print()}>Print or save as PDF</button>;
}

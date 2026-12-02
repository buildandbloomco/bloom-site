"use client";

import { useState } from "react";

/** One button that copies a ready-to-send message */
export default function CopyText({ text, label = "Copy" }: { text: string; label?: string }) {
  const [t, setT] = useState(label);
  return (
    <button type="button" className="linkbtn small" style={{ alignSelf: "flex-start" }} onClick={async () => {
      try { await navigator.clipboard.writeText(text); setT("Copied"); } catch { setT("Could not copy"); }
      setTimeout(() => setT(label), 2000);
    }}>{t}</button>
  );
}

"use client";
import { useState } from "react";

const AREAS = ["Rest and sleep", "My body", "My emotions", "My relationships", "My work", "My sense of purpose", "Joy and play", "My boundaries"];
const NUDGE: Record<string, string> = {
  "Rest and sleep": "Protect one earlier night this week, or one quiet morning with no phone for the first 30 minutes.",
  "My body": "Give your body five minutes today: a walk, a stretch, a glass of water before coffee.",
  "My emotions": "Name the feeling out loud or on paper. You don't have to fix it to feel it.",
  "My relationships": "Reach out to one person who fills you up, just to say hello.",
  "My work": "Pick one thing you can take off this week's list, delegate, or do later.",
  "My sense of purpose": "Write one sentence about why the work you do matters to you.",
  "Joy and play": "Schedule something that's just for fun, even 20 minutes counts.",
  "My boundaries": "Practice one kind, clear no this week. \"I can't take that on right now\" is enough.",
};

/** The Bloom Check from Set It Down: rate eight areas 1 to 10 and see the one that needs you most. Nothing is saved. */
export default function BloomCheckLite() {
  const [v, setV] = useState<Record<string, number>>(Object.fromEntries(AREAS.map((a) => [a, 5])));
  const [shown, setShown] = useState(false);
  const low = AREAS.reduce((a, b) => (v[b] < v[a] ? b : a), AREAS[0]);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <p className="small muted" style={{ margin: 0 }}>1 means running on empty. 10 means full and flourishing. There is no wrong score. Nothing you enter is saved.</p>
      {AREAS.map((a) => (
        <label key={a} className="bloom-row">
          <span>{a}</span>
          <input type="range" min={1} max={10} value={v[a]} onChange={(e) => { setV({ ...v, [a]: Number(e.target.value) }); setShown(false); }} aria-valuetext={`${v[a]} out of 10`} />
          <strong aria-hidden="true">{v[a]}</strong>
        </label>
      ))}
      <button type="button" className="btn btn-dark btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => setShown(true)}>See what needs me most</button>
      {shown && (
        <div className="card" role="status" style={{ background: "var(--cream)" }}>
          <p style={{ margin: 0 }}><strong>The area that needs you most right now: {low}.</strong></p>
          <p className="small" style={{ margin: "8px 0 0" }}>One small step: {NUDGE[low]}</p>
        </div>
      )}
    </div>
  );
}

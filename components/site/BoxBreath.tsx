"use client";
import { useEffect, useRef, useState } from "react";

const PHASES = ["Breathe in", "Hold", "Breathe out", "Hold, empty"] as const;
const ROUNDS = 4;

/** Box breathing: in 4, hold 4, out 4, hold 4, four rounds, with a square that grows and shrinks */
export default function BoxBreath() {
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0); // phase index over all rounds
  const [count, setCount] = useState(4);
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) return;
    t.current = setInterval(() => {
      setCount((c) => {
        if (c > 1) return c - 1;
        setStep((s) => {
          if (s + 1 >= ROUNDS * 4) { setRunning(false); setDone(true); return s; }
          return s + 1;
        });
        return 4;
      });
    }, 1000);
    return () => { if (t.current) clearInterval(t.current); };
  }, [running]);

  const phase = step % 4;
  const big = running && (phase === 0 || phase === 1);
  const start = () => { setStep(0); setCount(4); setDone(false); setRunning(true); };

  return (
    <div className="breath">
      <div className={`breath-box ${running ? "on" : ""} ${big ? "big" : ""}`} aria-hidden="true">
        <span>{running ? count : ""}</span>
      </div>
      <p className="breath-phase" role="status" aria-live="polite">
        {running ? `${PHASES[phase]} · round ${Math.floor(step / 4) + 1} of ${ROUNDS}` : done ? "Nice work. Notice your shoulders. Did they drop a little?" : "Four slow rounds, about one minute."}
      </p>
      {running
        ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRunning(false)}>Stop</button>
        : <button type="button" className="btn btn-dark btn-sm" onClick={start}>{done ? "Go again" : "Start breathing"}</button>}
      <ol className="small muted breath-steps">
        <li>Breathe in through your nose for a count of 4.</li>
        <li>Hold your breath gently for 4.</li>
        <li>Breathe out slowly through your mouth for 4.</li>
        <li>Hold, empty, for 4. Repeat four times.</li>
      </ol>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import { suitePost } from "./post";
import { inkOn, swatchColor, VIBES, type EventPlan, type Swatch } from "@/lib/eventplan-def";
import { newLocalId } from "@/components/admin/planning/ids";

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "Link"; } };

/** Where the client shares their palette, the feel, inspiration, and must-haves. Everything saves as they go. */
export default function DesignStudio({ initial, clientId }: { initial: EventPlan; clientId: string }) {
  const [p, setP] = useState(initial);
  const [palette, setPalette] = useState<Swatch[]>(initial.palette);
  const [brief, setBrief] = useState(initial.brief);
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState("");
  const [caption, setCaption] = useState("");
  const [pct, setPct] = useState<number | null>(null);
  const [batch, setBatch] = useState<{ at: number; of: number } | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  async function save(body: Record<string, unknown>, ok = "Saved") {
    setMsg("Saving...");
    try { const next = await suitePost(body); setP(next); setMsg(ok); return next; } catch (e) { setMsg((e as Error).message); return null; }
  }
  // The palette saves a moment after they stop changing it
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { save({ palette: palette.filter((s) => /^#[0-9a-f]{6}$/i.test(s.hex)) }, "Palette saved"); }, 700);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palette]);

  const setSw = (i: number, k: keyof Swatch, v: string) => setPalette((x) => x.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const toggle = (v: string) => save({ vibe: p.vibe.includes(v) ? p.vibe.filter((x) => x !== v) : [...p.vibe, v] });

  // Add one or many pictures. They upload one after another so none are lost.
  async function addPictures(list: FileList | File[]) {
    const files = [...list].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type)).slice(0, 30);
    if (file.current) file.current.value = "";
    if (!files.length) { setMsg("Choose JPG, PNG, or WebP pictures."); return; }
    setMsg("");
    const check = await fetch("/api/portal/upload").then((r) => r.json()).catch(() => ({ ready: false }));
    if (!check.ready) { setMsg(check.error || "Picture uploads are not turned on yet. Paste a link instead."); return; }
    let added = 0; const skipped: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setBatch({ at: i + 1, of: files.length }); setPct(0);
      try {
        if (f.size > 20 * 1024 * 1024) throw new Error("over 20 MB");
        const safe = f.name.toLowerCase().replace(/[^a-z0-9.\-]+/g, "-").slice(-60);
        const blob = await upload(`clients/${clientId}/inspiration-${safe}`, f, { access: "public", handleUploadUrl: "/api/portal/upload", onUploadProgress: (e) => setPct(Math.round(e.percentage)) });
        const next = await suitePost({ inspiration: { url: blob.url, caption } });
        setP(next); added++;
      } catch (e) { skipped.push(`${f.name} (${(e as Error).message || "did not upload"})`); }
    }
    setPct(null); setBatch(null);
    if (added) setCaption("");
    setMsg(skipped.length ? `Added ${added} of ${files.length}. Not added: ${skipped.join(", ")}` : `Added ${added} picture${added === 1 ? "" : "s"} to your board`);
  }

  return (
    <div className="stack" style={{ gap: 70 }}>
      <section>
        <div className="st-head left"><span className="st-eyebrow">The palette</span><h2>Your colors</h2><p>Tap a color to change it, and give each one a name. These guide every linen, bloom, and detail.</p></div>
        <div className="st-palette">
          {palette.map((s, i) => (
            <div key={s.id} className="st-sw">
              <div className="chip" style={{ background: swatchColor(s.hex), color: inkOn(s.hex) }}>
                <input type="color" value={swatchColor(s.hex)} onChange={(e) => setSw(i, "hex", e.target.value)} aria-label={`Change ${s.name || "this color"}`} />
                <span className="hex">{s.hex}</span>
                <button type="button" className="rm" onClick={() => setPalette((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${s.name || "this color"}`}>&times;</button>
              </div>
              <input className="name" type="text" value={s.name} placeholder="Name this color" onChange={(e) => setSw(i, "name", e.target.value)} aria-label="Color name" />
            </div>
          ))}
          {palette.length < 16 && <button type="button" className="st-sw add" onClick={() => setPalette((x) => [...x, { id: newLocalId(), name: "", hex: "#d9b8a6" }])}>+ Add a color</button>}
        </div>
      </section>

      <section>
        <div className="st-head"><span className="st-eyebrow">The feel</span><h2>How should it feel?</h2><p>Choose every word that fits.</p></div>
        <div className="st-vibes">
          {[...new Set([...VIBES, ...p.vibe])].map((v) => <button key={v} type="button" className="st-vibe" aria-pressed={p.vibe.includes(v)} onClick={() => toggle(v)}>{v}</button>)}
        </div>
      </section>

      <section>
        <div className="st-head left"><span className="st-eyebrow">Inspiration</span><h2>Your board</h2><p>Add pictures you love (choose several at once, or drag them in), or paste links from Pinterest, TikTok, Instagram, or a shop. Tell us what caught your eye.</p></div>
        <div className={`st-card stack${over ? " st-drop" : ""}`} style={{ gap: 14, marginBottom: 26 }}
          onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (pct === null && e.dataTransfer.files.length) addPictures(e.dataTransfer.files); }}>
          <label className="st-field">What you love about it <span style={{ textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>(optional)</span><input type="text" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="The cascading greenery, the leopard linen" /></label>
          <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
            <button type="button" className="st-btn solid sm" disabled={pct !== null} onClick={() => file.current?.click()}>{pct !== null ? (batch && batch.of > 1 ? `Uploading ${batch.at} of ${batch.of} · ${pct}%` : `Uploading ${pct}%`) : "Upload pictures"}</button>
            <input ref={file} type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Choose pictures" onChange={(e) => e.target.files?.length && addPictures(e.target.files)} />
            <span className="st-muted small">or</span>
            <input className="st-input" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a link https://" style={{ flex: "1 1 260px", padding: "10px 14px" }} aria-label="Inspiration link" />
            <button type="button" className="st-btn sm" disabled={!link.trim()} onClick={async () => { if (await save({ inspiration: { url: link.trim(), caption } }, "Added to your board")) { setLink(""); setCaption(""); } }}>Add link</button>
          </div>
        </div>
        {p.inspiration.length === 0 ? <div className="st-empty"><span className="st-display">Your board is waiting</span>Add the first piece of inspiration above.</div> : (
          <div className="st-board">
            {p.inspiration.map((i) => (
              <figure key={i.id}>
                {i.kind === "image" ? <img src={i.url} alt={i.caption || "Inspiration"} loading="lazy" /> : <a className="lnk" href={i.url} target="_blank" rel="noopener noreferrer"><span className="st-eyebrow">{host(i.url)}</span><b>Open the link &#8599;</b></a>}
                <figcaption>
                  <span>{i.caption || (i.by === "us" ? "From Build & Bloom" : "")}</span>
                  {i.by === "client" && <button type="button" className="st-link small" onClick={() => save({ removeInspiration: i.id }, "Removed")}>Remove</button>}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="st-head left"><span className="st-eyebrow">In your words</span><h2>Must-haves and ideas</h2><p>Anything you are dreaming of, anything that matters to you, and anything you would rather we avoid.</p></div>
        <div className="st-grid-2">
          <label className="st-field">Must-haves<textarea rows={6} value={brief.mustHaves} onChange={(e) => setBrief((x) => ({ ...x, mustHaves: e.target.value }))} onBlur={() => brief.mustHaves !== p.brief.mustHaves && save({ brief: { mustHaves: brief.mustHaves } })} placeholder="A different color cake at every table. Leopard print somewhere unexpected." /></label>
          <label className="st-field">Please avoid<textarea rows={6} value={brief.avoid} onChange={(e) => setBrief((x) => ({ ...x, avoid: e.target.value }))} onBlur={() => brief.avoid !== p.brief.avoid && save({ brief: { avoid: brief.avoid } })} placeholder="Baby's breath, anything too rustic" /></label>
        </div>
        <label className="st-field" style={{ marginTop: 22 }}>Anything else<textarea rows={5} value={brief.notes} onChange={(e) => setBrief((x) => ({ ...x, notes: e.target.value }))} onBlur={() => brief.notes !== p.brief.notes && save({ brief: { notes: brief.notes } })} /></label>
      </section>

      <section className="st-card" style={{ textAlign: "center", padding: "46px 26px" }}>
        {p.briefSubmittedAt ? (
          <>
            <span className="st-eyebrow">Received</span>
            <h2 className="st-display" style={{ fontSize: "2rem", margin: "12px 0" }}>Thank you for sharing your vision</h2>
            <p className="st-muted" style={{ maxWidth: 520, margin: "0 auto" }}>You can keep adding colors and inspiration any time. We see every change.</p>
          </>
        ) : (
          <>
            <span className="st-eyebrow">When you are ready</span>
            <h2 className="st-display" style={{ fontSize: "2rem", margin: "12px 0" }}>Send your vision to us</h2>
            <p className="st-muted" style={{ maxWidth: 520, margin: "0 auto 22px" }}>Everything saves as you go. Let us know when it feels complete and we will begin designing.</p>
            <button type="button" className="st-btn solid" onClick={() => save({ submitBrief: true }, "Sent. Thank you!")}>Send to Build &amp; Bloom</button>
          </>
        )}
      </section>
      {msg && <p className="st-saved" role="status" aria-live="polite" style={{ position: "fixed", right: 22, bottom: 22, background: "var(--st-card)", border: "1px solid var(--st-line)", padding: "10px 16px", margin: 0, zIndex: 40 }}>{msg}</p>}
    </div>
  );
}

import { swatchColor, type Swatch } from "@/lib/eventplan-def";

/**
 * A soft backdrop for the Design Studio: watercolor washes in the couple's own colors, with fine botanical line work
 * in the corners. It sits behind the page and never takes clicks.
 */
export default function BloomBackdrop({ palette }: { palette: Swatch[] }) {
  const hexes = palette.map((s) => swatchColor(s.hex)).filter((h) => h !== "#e8e1d6");
  const pick = (i: number, fallback: string) => hexes.length ? hexes[(i * Math.max(1, Math.floor(hexes.length / 4))) % hexes.length] : fallback;
  const vars = { "--b1": pick(0, "#e9c9c0"), "--b2": pick(1, "#d9c7a0"), "--b3": pick(2, "#c9d3b4"), "--b4": pick(3, "#e6d2c4") } as React.CSSProperties;
  return (
    <div className="st-bloom" style={vars} aria-hidden="true">
      <span className="wash w1" /><span className="wash w2" /><span className="wash w3" /><span className="wash w4" />
      <Sprig className="sprig s1" />
      <Sprig className="sprig s2" />
      <Sprig className="sprig s3" />
    </div>
  );
}

function Sprig({ className }: { className: string }) {
  const leaf = (x: number, y: number, r: number, s = 1) => <path key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} d="M0 0 C 10 -14, 30 -16, 44 -6 C 30 4, 12 8, 0 0 Z M2 -1 L 40 -6" />;
  const bloom = (x: number, y: number, s = 1) => (
    <g key={`b${x}${y}`} transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -4 C 8 -12, 8 -26, 0 -32 C -8 -26, -8 -12, 0 -4 Z" />)}
      <circle r="4" />
    </g>
  );
  return (
    <svg className={className} viewBox="0 0 320 420" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M150 415 C 140 330, 168 250, 150 170 C 138 112, 160 62, 196 28" />
      <path d="M152 300 C 120 280, 92 250, 70 206" />
      <path d="M156 220 C 190 196, 216 170, 232 128" />
      {leaf(150, 360, -150, 1.1)}{leaf(152, 330, -30, 1)}{leaf(118, 268, -125, 0.9)}{leaf(150, 250, -40, 0.9)}
      {leaf(196, 178, -60, 0.8)}{leaf(150, 140, -140, 0.85)}{leaf(164, 96, -30, 0.75)}
      {bloom(196, 28, 1)}{bloom(70, 200, 0.8)}{bloom(234, 124, 0.7)}
    </svg>
  );
}

import fs from "fs";
import path from "path";

/** Shows public/founder.jpg (or .png/.webp) if you add one, otherwise the logo */
function founderPhoto(): string | null {
  for (const ext of ["jpg", "jpeg", "png", "webp"]) {
    if (fs.existsSync(path.join(process.cwd(), "public", `founder.${ext}`))) return `/founder.${ext}`;
  }
  return null;
}

const hasCutout = () => fs.existsSync(path.join(process.cwd(), "public", "founder-cutout.webp"));

/** logoOnly keeps the logo even when a founder photo exists (used at the top of the home page) */
export default function FounderArch({ pill = "Founder", logoOnly = false }: { pill?: string; logoOnly?: boolean }) {
  // Like the Reset Circle carousel cover: Jadon cut out from her background, a clay arch behind her,
  // the photo meeting the panel's left and bottom edges so its own crop lines never show
  if (!logoOnly && hasCutout()) {
    return (
      <div className="founder-pop">
        <div className="founder-pop-arch" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/founder-cutout.webp" alt="Jadon Thomas, founder of Build & Bloom Collective" width={1000} height={1363} />
        <span className="pill">{pill}</span>
      </div>
    );
  }
  const photo = logoOnly ? null : founderPhoto();
  return (
    <div className="arch-frame">
      <div className="back" />
      <div className="front" style={photo ? { background: "var(--tan)" } : undefined}>
        {photo ? (
          <img src={photo} alt="Jadon Thomas, founder of Build & Bloom Collective" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <img src="/logo.png" alt="" />
        )}
      </div>
      <span className="pill">{pill}</span>
    </div>
  );
}

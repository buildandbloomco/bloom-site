import { circleEvents } from "@/lib/circle";
import { buildIcs } from "@/lib/ics";

// One gathering as a calendar file ("Add to my calendar")
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const e = (await circleEvents()).find((x) => x.slug === slug && x.when);
  if (!e) return new Response("Not found", { status: 404 });
  const ics = buildIcs("The Reset Circle", [{ uid: `circle-${e.slug}`, title: e.headline || e.name, date: e.when!.date, start: e.when!.start, end: e.when!.end, location: e.when!.location }]);
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="${e.slug}.ics"` } });
}

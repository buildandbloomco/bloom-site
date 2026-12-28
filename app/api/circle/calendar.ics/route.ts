import { circleEvents } from "@/lib/circle";
import { buildIcs } from "@/lib/ics";

// The Reset Circle calendar people subscribe to on their phone. New gatherings appear on their own.
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const events = (await circleEvents()).filter((e) => e.when);
  const ics = buildIcs("The Reset Circle", events.map((e) => ({ uid: `circle-${e.slug}`, title: e.headline || e.name, date: e.when!.date, start: e.when!.start, end: e.when!.end, location: e.when!.location, description: `Save your seat: ${origin}/event/${e.slug}` })));
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "public, max-age=900" } });
}

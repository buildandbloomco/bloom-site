import { rateLimit } from "@/lib/data";
import { clientIp, error, json } from "@/lib/http";
import { findMember } from "@/lib/circle";
import { sendMemberLink } from "@/lib/circle-email";

// "Email me my link": the same answer whether or not the address is a member, so it never reveals who joined
export async function POST(req: Request) {
  const ip = await clientIp();
  if (!(await rateLimit(`circlelink:${ip}`, 5, 60 * 60))) return error("Too many tries. Please try again later.", 429);
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error("Please add a valid email address.");
  const m = await findMember(email);
  if (m) await sendMemberLink(m, false).catch(() => null);
  return json({ ok: true });
}

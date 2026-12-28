import { NextResponse } from "next/server";
import { memberFromToken, startMemberSession } from "@/lib/circle";

// The link in a member's email: signs them in on this device and opens their page
export async function GET(req: Request) {
  const url = new URL(req.url);
  const m = await memberFromToken(url.searchParams.get("k"));
  if (!m) return NextResponse.redirect(new URL("/reset-circle/members?link=expired", url));
  await startMemberSession(m.id);
  return NextResponse.redirect(new URL("/reset-circle/members", url));
}

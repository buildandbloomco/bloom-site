import "server-only";
import { kv } from "./kv";
import { listClients, getClient, saveClient } from "./data";
import { blankConsult, normalizeConsult } from "./consult";
import { newId } from "./crypto";
import type { ConsultOption } from "./types";

/**
 * One-time (Dec 4, 2026): prep and proposal options for Dr. Ben Johnson's consult today.
 * Fills today's sheet if one exists (only empty fields), or starts one.
 */
const FLAG = "bb:mig:drben-consult1";
const TODAY = "2026-12-04";

const PREP = `BEFORE THE CALL (Dec 4, 1 PM)

His voicemail: he has a program he is promoting, needs help with the technical side of YouTube and Spotify, some video work, and more clients. He says his budget is small.

WHAT HIS WEBSITE SHOWS (slaygiant.com)
- Brand: Slay Your Giant, built on his AIM system (Active Intentional Movement). Message: "Movement Creates Clarity."
- Audience: individuals, churches, schools, organizations, leaders, families, plus a youth track (Youth Horizon Initiative).
- He already has a lot to sell: e-book $29.95, 7-Day Calibration Workbook $19.95, youth audio sprint $27, youth mentorship $29/month, 7-Day Dr. Ben Calibration $499 (limited to 15 leaders), 12-week Sovereign Cohort $1,500, 6-Month Mentorship $12,000. Free 7-Day Plan and a weekly email, The Anchor.

THE REAL PROBLEM: THE SITE CAN'T TURN VISITORS INTO CLIENTS
- "Book Dr. Ben" goes to an email signup, not a calendar.
- No checkout or payment links for any paid offer.
- No links to YouTube, Spotify, a podcast, or social media. I could not find a channel or podcast for him online.
- The free 7-Day Plan, the $19.95 workbook, and the $499 Calibration are confusingly similar.
- No contact info, About/credentials, FAQ, privacy policy, or terms. The forms collect phone numbers with no privacy notice.
- The hero video is labeled a "Live AI Avatar Briefing" but never clearly says the presenter is AI.

Bottom line: he doesn't need more content or more offers yet. He needs one clear path from "found me" to "paid me." YouTube and Spotify only help once that path exists.

QUESTIONS TO ASK
1. Which program is he promoting right now, and when does it start? One of the seven, or something new?
2. How many new clients does he want in the next 90 days?
3. Budget: what number is he comfortable with? (Ask early so you pick the right option.)
4. Does he have recorded videos or audio already? Does he have YouTube and Spotify accounts, and who has the logins?
5. Who records and edits now? How many hours a week can he give this?
6. Where do his clients come from today: churches, speaking, word of mouth?
7. The AI avatar: is he set on it? People trust a clear "this is an AI version of me" label more than a surprise.

WHAT TO OFFER (drafted below in Proposal options; adjust on the call)
- Option 1, Strategy Session: one 90-minute session to pick the one program and map the path. Best if the budget is very tight. Credit it toward Option 2 if he upgrades within 30 days.
- Option 2, Launch Setup Sprint (recommended): the session plus YouTube and Spotify setup, his first 2 to 3 uploads, and fixing the site's booking, checkout, and privacy gaps.
- Option 3, Sprint plus 3 months of support: Option 2 plus monthly check-ins.
- Video editing: set him up with a simple CapCut or Descript template workflow, or refer him to an editor. Don't take on ongoing editing.
- A two-payment plan is fine for a small budget.

IF HE ASKS WHY THE WEBSITE MATTERS
"YouTube and Spotify will bring people to you, but right now, when they get to your site, there's no way to book a call or pay. I'd start by making sure every view can turn into a client, then we build the channels. That way your budget goes toward getting clients, not just views."`;

const OPTIONS: Omit<ConsultOption, "id">[] = [
  {
    name: "Strategy Session", badge: "", recommended: false, retainer: 0,
    summary: "One focused session to choose the program you promote for the next 90 days and map the path from a viewer to a paying client.",
    includes: "90-minute strategy session: choose your one program for the next 90 days\nYour client path: video or episode, to your free 7-Day Plan, to email, to a booking call or checkout\nA written 90-day plan in your client portal\nCredit toward the Launch Setup Sprint if you upgrade within 30 days",
    prices: "Strategy session and 90-day plan: 300",
  },
  {
    name: "Launch Setup Sprint", badge: "Recommended", recommended: true, retainer: 475,
    summary: "Everything in the Strategy Session, plus the technical setup for YouTube and Spotify, and the website fixes that turn views into booked clients.",
    includes: "Everything in the Strategy Session\nYouTube: channel set up or cleaned up, with branding, description, links, and playlists\nSpotify for Creators: one recording goes to both YouTube and Spotify\nYour first 2 to 3 uploads: titles, descriptions that link back to your site, and thumbnails from a template\nWebsite fixes: a real booking link, a checkout link for the program you are promoting, and a privacy policy for your forms\nA one-page checklist so you can post each new episode on your own",
    prices: "Strategy session and 90-day plan: 300\nYouTube and Spotify setup and first uploads: 350\nWebsite booking, checkout, and privacy fixes: 300",
  },
  {
    name: "Launch Sprint + 3 Months of Support", badge: "", recommended: false, retainer: 475,
    summary: "The full Launch Setup Sprint, plus a monthly check-in for three months to review what is working and adjust.",
    includes: "Everything in the Launch Setup Sprint\nThree monthly check-in calls: what is bringing clients in, and what to change\nHelp adjusting your titles, links, and offer as you learn what works",
    prices: "Launch Setup Sprint: 950\nMonthly check-ins (3 months): 500",
  },
];

let running: Promise<void> | null = null;
export function seedDrBen() {
  if (!running) running = (async () => {
    if (await kv().get(FLAG)) return;
    const found = (await listClients()).find((c) => /ben\s+(c\.?\s+)?johnson|dr\.?\s*ben/i.test(`${c.name} ${c.contactName}`));
    if (!found) return; // try again next time
    const client = (await getClient(found.id))!;
    let sheet = client.consults.find((x) => x.date === TODAY);
    if (!sheet) { sheet = blankConsult(newId(), client.name); sheet.date = TODAY; client.consults.unshift(sheet); }
    normalizeConsult(sheet);
    if (!sheet.prep?.trim()) sheet.prep = PREP;
    if (!sheet.options?.length) sheet.options = OPTIONS.map((o) => ({ ...o, id: newId() }));
    if (!sheet.tier) sheet.tier = "business";
    const a = sheet.about;
    if (!a.business.trim()) a.business = "Slay Your Giant";
    if (!a.offer.trim()) a.offer = "Slay Your Giant coaching (AIM system): e-book, workbook, 7-Day Calibration ($499), 12-week Sovereign Cohort ($1,500), 6-Month Mentorship ($12,000), and a youth track";
    if (!a.audience.trim()) a.audience = "Individuals, churches, schools, organizations, leaders, families, and youth";
    if (!a.links.trim()) a.links = "https://www.slaygiant.com";
    if (!sheet.budget.trim()) sheet.budget = "Small (he said so in his voicemail). Confirm a number.";
    if (!sheet.focusAreas.length) sheet.focusAreas = ["Marketing & visibility", "Offers & pricing", "Systems & operations"];
    await saveClient(client);
    await kv().set(FLAG, true);
  })().catch((e) => { running = null; throw e; });
  return running;
}

/**
 * One-time (Dec 4, 2026): Dr. Ben chose the Launch Setup Sprint on a payment plan.
 * His proposal becomes that one option with the plan, and his portal stays closed until he accepts and pays the retainer.
 */
const FLAG2 = "bb:mig:drben-plan1";
const PLAN = [
  { label: "Retainer", amount: 300, due: "2026-12-10" },
  { label: "Payment 2", amount: 325, due: "2027-01-10" },
  { label: "Payment 3", amount: 325, due: "2027-02-10" },
];
let running2: Promise<void> | null = null;
export function drBenPlan() {
  if (!running2) running2 = (async () => {
    if (await kv().get(FLAG2)) return;
    await seedDrBen().catch(() => {});
    const found = (await listClients()).find((c) => /ben\s+(c\.?\s+)?johnson|dr\.?\s*ben/i.test(`${c.name} ${c.contactName}`));
    if (!found) return;
    const client = (await getClient(found.id))!;
    const { getProposal, saveProposal } = await import("./proposals");
    const { parseIncludes, parsePriceLines } = await import("./consult");
    const p = await getProposal(client.id);
    if (p?.status === "accepted") {
      client.investment.schedule = PLAN.map((x) => ({ ...x }));
      client.investment.retainer = PLAN[0].amount;
    } else {
      let opt = p?.options.find((o) => /launch setup sprint/i.test(o.name) && !/\+|support/i.test(o.name));
      if (!opt) {
        const sheetOpt = client.consults.flatMap((c) => c.options ?? []).find((o) => /launch setup sprint/i.test(o.name) && !/\+|support/i.test(o.name));
        if (!sheetOpt) return; // nothing to build from yet
        opt = { id: newId(), name: sheetOpt.name, badge: "", recommended: true, summary: sheetOpt.summary, serviceIds: [], customItems: parseIncludes(sheetOpt.includes), lineItems: parsePriceLines(sheetOpt.prices), retainer: 300 };
      }
      Object.assign(opt, { badge: "Your choice", recommended: true, retainer: PLAN[0].amount, schedule: PLAN.map((x) => ({ ...x })) });
      const next = p ?? { status: "draft" as const, intro: "", expires: "", options: [], sentAt: null, viewedAt: null, acceptedAt: null, acceptedOptionId: "", acceptedName: "", acceptedTitle: "", acceptedIp: "" };
      next.options = [opt];
      next.intro = "Thank you for our conversation. You chose the Launch Setup Sprint, on a payment plan that fits your budget: $300 to begin, then $325 in January and $325 in February. You can pay by card or Zelle right in your portal. Once you accept and your retainer is in, your full portal opens and we get started.";
      await saveProposal(client.id, next);
    }
    client.gateUntilPaid = true;
    await saveClient(client);
    await kv().set(FLAG2, true);
  })().catch((e) => { running2 = null; throw e; });
  return running2;
}

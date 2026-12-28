/** Private, code-gated offer pages for live events (a mastermind, a conference, a workshop room).
 *  Shared by the browser and the server. Edited in admin under Events > Edit event pages; these are the starting values.
 *  The room code lives only on the server (lib/events.ts). */

export interface EventTier {
  id: string;
  name: string;
  /** One line under the name */
  tagline: string;
  price: number;
  /** A lower "decide today" price that ends at a set moment (ISO), then the regular event price applies */
  early?: { price: number; until: string };
  /** Your usual price, shown crossed out. Leave out when there is no usual price. */
  was?: number;
  includes: string[];
  /** Catalog services this becomes in their portal and agreement */
  serviceIds: string[];
  /** Optional smaller first payment that holds the event price */
  deposit?: number;
  depositNote?: string;
  /** Highlight this one */
  featured?: boolean;
  /** Needs a signed agreement (sessions and packages do; a digital kit does not) */
  agreement: boolean;
  /** What happens right after they pay, shown on the welcome page */
  next: string[];
  /** false = hidden from guests */
  active?: boolean;
  /** Limited spots. Offers that share a pool name share the same spots, even across events. */
  spots?: number;
  pool?: string;
  /** Guests can only reserve with the deposit (the full price is settled later, in their portal) */
  depositOnly?: boolean;
  /** Show the price as "From $X" */
  fromPrice?: boolean;
  /** Turn on the build workspace in their portal, for this kind of build */
  build?: "systems-landing" | "systems-portal" | "systems-hub";
}

export interface EventOffer {
  slug: string;
  /** Shown to guests, e.g. "the Mastermind" */
  name: string;
  /** The offer closes at this moment (ISO with offset) */
  endsAt: string;
  intro: string;
  tiers: EventTier[];
  /** false = the page shows as closed */
  active?: boolean;
  /** Open to the public: no room code, listed on the Workshops page */
  open?: boolean;
  /** Big headline on the page (default: "Leave empowered, with a next step.") */
  headline?: string;
  /** When and where, e.g. "Saturday, Nov 14 · 11 AM to 12:30 PM ET · Live on Zoom" */
  details?: string;
  /** Header photo for the page and link previews, e.g. "/events/reset-circle.jpg" */
  image?: string;
  /** Buyers can give a seat as a gift and print a gift certificate */
  giftable?: boolean;
  /** What buyers get: "guest" = a simple guest pass (ticket, receipt, follow-up call), for personal events.
   *  Not set = a full client portal (Money, business tools, billing), for business events. */
  access?: "guest";
  /** Guidebooks every guest gets in their portal once their seat is paid or given, e.g. ["right-yes"] */
  guideSlugs?: string[];
  /** Guests get the Wellness Library through this day (YYYY-MM-DD) once their seat is paid or given */
  libraryUntil?: string;
}

/** Personal events give buyers a guest pass instead of a business client portal */
export const isGuestEvent = (e: Pick<EventOffer, "access">) => e.access === "guest";

/** Add an event's books to someone's portal (once their seat is paid or given). The caller saves. */
export function addEventBooks(c: { guideSlugs?: string[]; kind?: string }, e: Pick<EventOffer, "guideSlugs">) {
  if (!e.guideSlugs?.length) return false;
  const have = c.guideSlugs ?? (c.kind === "guest" ? [] : ["client-guidebook"]);
  const next = Array.from(new Set([...have, ...e.guideSlugs]));
  if (next.length === have.length) return false;
  c.guideSlugs = next;
  return true;
}

/** Built-in header photos, used when an event has no image of its own */
const EVENT_IMAGES: Record<string, string> = { "reset-circle": "/events/reset-circle.jpg" };
export const eventImage = (e: Pick<EventOffer, "slug" | "image">) => e.image || EVENT_IMAGES[e.slug] || "";

const PORTAL = "Your own private Build & Bloom portal with Money: budget, income buckets you drag and drop, team pay, and tax dates";
const BOOKS = "Every Build & Bloom guidebook, including the new Pour From Wholeness practitioner wellness guide";
const TOOLSLINE = "Books & Tools: 12 interactive tools, from a Pricing & Pay Calculator to a 90-Day Priority Planner";


const SYSTEMS = (endsNote: string): EventTier => ({
  id: "systems",
  active: false,
  name: "The Bloom Systems Build",
  tagline: "Your portal, operations, and SOPs, built for you.",
  price: 4997,
  was: 6400,
  fromPrice: true,
  includes: [
    "Portal + SOPs, $4,997 (usually $6,400): your own proposal and payment portal, plus SOP & Systems Documentation",
    "Full Operations Hub + SOPs, $7,997 (usually $11,975): the complete hub, SOP & Systems Documentation, and 3 months of the Systems Care Plan",
    "We choose the right build together in your consult",
    "Your $1,500 deposit holds your spot and this price, and counts toward your build",
    "You own everything, on accounts in your name. Running costs are about $40 a month, paid directly to Vercel and Claude",
  ],
  serviceIds: ["systems-portal", "addon-sops"],
  deposit: 1500,
  depositOnly: true,
  depositNote: `Reserves your build spot and ${endsNote} price. We confirm Portal or Full Hub at your consult, and the balance is paid in your portal.`,
  spots: 5,
  pool: "systems-builds-2026",
  build: "systems-portal",
  agreement: true,
  next: ["Sign your service agreement at the top of your portal.", "Book your build consult from your portal. We'll confirm Portal or Full Hub together.", "Start your build questionnaire under \"Your build\". It saves as you go."],
});

const VIP_SYSTEMS = (endsNote: string): EventTier => ({
  id: "vip-systems",
  name: "VIP + Systems Bundle",
  tagline: "The VIP Bloom Plan and your Systems Build together, plus a bonus session.",
  price: 5497,
  was: 8800,
  fromPrice: true,
  featured: true,
  includes: [
    "Everything in the VIP Bloom Plan: three strategy sessions, a 90-day plan, a Money Setup Session, and VIP scheduling",
    "The Bloom Systems Build: Portal + SOPs at $5,497 for the bundle, or Full Operations Hub + SOPs at $8,497",
    "Bonus: a fourth strategy session to launch your new system with your team (a $350 value)",
    "Less than buying them separately, even at today's VIP price",
    "Your $1,500 deposit holds your spot and this price, and counts toward your bundle",
  ],
  serviceIds: ["strategy", "addon-money-setup", "systems-portal", "addon-sops", "addon-intensive"],
  deposit: 1500,
  depositOnly: true,
  depositNote: `Reserves your build spot and ${endsNote} bundle price. We confirm Portal or Full Hub at your consult, and the balance is paid in your portal.`,
  spots: 5,
  pool: "systems-builds-2026",
  build: "systems-portal",
  agreement: true,
  next: ["Sign your service agreement at the top of your portal.", "Book your first strategy session from your portal. VIP clients get a session within 7 days.", "Start your build questionnaire under \"Your build\". It saves as you go."],
});

// C.R.E.A.T.E. (Oct 2026) is over and no longer offered. Its offers stay here only as the template for the mastermind below.
const CREATE_TEMPLATE: EventOffer = {
    slug: "create",
    name: "C.R.E.A.T.E.",
    endsAt: "2026-10-18T23:59:00-04:00",
    intro: "You came to C.R.E.A.T.E. to connect, restore, and leave empowered. These offers are for the people in this room, only through Sunday night, so the momentum from this weekend has somewhere to go.",
    tiers: [
      {
        id: "seed",
        active: false,
        name: "Bloom Books Bundle",
        tagline: "Start on your own, today.",
        price: 37,
        includes: ["Pour From Wholeness, the practitioner wellness guide, only available to clients", TOOLSLINE, PORTAL, "Bonus: the full Build & Bloom guidebook collection"],
        serviceIds: [],
        agreement: false,
        next: ["Open your portal and find your books under Books & Tools.", "Then open Money and start with \"How to use Money\"."],
      },
      {
        id: "sprout",
        name: "Strategy Intensive + Books",
        tagline: "One focused session on what is stuck, plus the full guidebook collection.",
        price: 297,
        was: 350,
        includes: ["A 90-minute one-on-one working session on your top priority", "A written action plan in your portal, with next steps you can actually do", BOOKS, TOOLSLINE, PORTAL],
        serviceIds: ["addon-intensive"],
        agreement: true,
        next: ["Sign your short service agreement at the top of your portal.", "Book your Strategy Intensive from your portal. Use it within 30 days.", "Your books are in your portal under Books & Tools."],
      },
      {
        id: "bloom",
        name: "VIP Bloom Plan",
        tagline: "Strategy, structure, and support for the next 90 days.",
        price: 1397,
        early: { price: 997, until: "2026-10-17T23:59:00-04:00" },
        was: 2400,
        includes: ["Three strategy sessions and a 90-day plan built with you in your portal", "Bonus: a Money Setup Session to organize your finances together (a $350 value)", "VIP scheduling: your first session within 7 days", "Email support between sessions", BOOKS, TOOLSLINE, PORTAL],
        serviceIds: ["strategy", "addon-money-setup"],
        deposit: 500,
        depositNote: "Hold your C.R.E.A.T.E. price with $500 today. The balance is due before your first session, in your portal.",
        agreement: true,
        next: ["Sign your service agreement at the top of your portal.", "Book your first strategy session from your portal. VIP clients get a session within 7 days.", "Pay any remaining balance in your portal before that session."],
      },
      SYSTEMS("your C.R.E.A.T.E."),
      VIP_SYSTEMS("your C.R.E.A.T.E."),
    ],
};

export const DEFAULT_EVENTS: EventOffer[] = [];

// The October 26 mastermind: same offers, its own dates. Off until you add its name and dates in admin.
{
  const c = CREATE_TEMPLATE;
  DEFAULT_EVENTS.push({
    slug: "oct26",
    name: "the October 26 mastermind",
    endsAt: "2026-10-28T23:59:00-04:00",
    intro: "These offers are for the people in this room, for a short time only, so the momentum from this mastermind has somewhere to go.",
    active: false,
    tiers: c.tiers.map((t) => ({
      ...t,
      ...(t.early ? { early: { ...t.early, until: "2026-10-26T23:59:00-04:00" } } : {}),
      depositNote: t.depositNote?.replace("your C.R.E.A.T.E.", "your mastermind").replace("C.R.E.A.T.E.", "mastermind"),
    })),
  });
}

// Public $27 virtual workshop, and the private follow-up offer for attendees (turn on after the workshop)
DEFAULT_EVENTS.push(
  {
    slug: "build-it-workshop",
    name: "Build It So It Doesn't Break You",
    headline: "Build It So It Doesn't Break You",
    details: "Saturday, November 14 · 11:00 AM to 12:30 PM ET · Live on Zoom",
    endsAt: "2026-11-14T10:00:00-05:00",
    intro: "A hands-on workshop for women business owners. Find what's draining your business with the Bloom Check, then build three tools in the room: a pay-yourself-first money plan, a weekly schedule that protects your energy, and your first written process.",
    open: true,
    active: false, // replaced by the in-person Reset Circle on Dec 5
    tiers: [{
      id: "seat", name: "Workshop seat", tagline: "90 minutes, live and hands-on. Only 15 seats.", price: 27,
      includes: ["The Bloom Check, scored and explained", "A pay-yourself-first money plan", "A weekly schedule that protects your energy", "Your first SOP, written in the room", "A free 20-minute one-on-one Bloom Check debrief after the workshop", "Your own Build & Bloom portal with Money and 12 business tools"],
      serviceIds: [], agreement: false, spots: 15, pool: "build-it-nov-2026",
      next: ["Your Zoom link will be emailed to you 2 days before the workshop.", "Before the workshop, take the Bloom Check in your portal under Books & Tools.", "After the workshop, book your free 20-minute debrief from the Bloom Check page."],
    }],
  },
  {
    slug: "build-it-next-step",
    name: "Build It workshop",
    headline: "Your next step, workshop pricing",
    details: "For workshop attendees only, for 72 hours",
    endsAt: "2026-11-17T11:00:00-05:00",
    intro: "You built the tools. Now let's put them to work on your business, together.",
    active: false,
    tiers: [{
      id: "intensive", name: "Strategy Intensive", tagline: "90 minutes on your top priority, with a written plan.", price: 223, was: 350,
      includes: ["A 90-minute one-on-one working session", "A written action plan in your portal", "Workshop price: $250, minus the $27 you already paid"],
      serviceIds: ["addon-intensive"], agreement: true,
      next: ["Sign your short service agreement at the top of your portal.", "Book your Strategy Intensive from your portal within 30 days."],
    }],
  },
);

// In-person day of rest and reset at Peace on the Pond, open to the public.
// The Reset Circle is a community presented by Build & Bloom Collective x Peace on the Pond: low-ticket classes, high-ticket retreats.
export const PRESENTED = "Build & Bloom Collective x Peace on the Pond";
export const RESET_CIRCLE: EventOffer = {
  slug: "reset-circle",
  name: "The Reset Circle",
  image: "/events/reset-circle.jpg",
  giftable: true,
  access: "guest",
  guideSlugs: ["right-yes"],
  libraryUntil: "2027-04-30",
  headline: "The Reset Circle Retreat: a first quarter reset",
  details: "Saturday, January 30, 2027 · 10:00 AM to 5:00 PM · Peace on the Pond",
  endsAt: "2027-01-29T18:00:00-05:00",
  intro: "Build & Bloom Collective x Peace on the Pond present the Reset Circle Retreat. The Reset Circle is becoming a monthly community, and this gathering is part of the series. Start the new year slowly, on purpose. A quiet day on the 10-acre Peace on the Pond estate to rest, reconnect with yourself and other women, let go of what last year asked of you, and leave rooted in your one priority for the first quarter. Built around the Collective Connection Experience, with a sound bath, a mirror affirmation practice, and take-home gifts for every guest. Low pressure, no experience needed. Full itinerary coming soon.",
  open: true,
  active: true,
  tiers: [{
    id: "seat", name: "Your seat", tagline: "A full day of rest and reset, in person. Only 20 seats.", price: 222,
    early: { price: 157, until: "2027-01-16T23:59:00-05:00" },
    includes: [
      "A quiet morning to slow down and arrive",
      "A sound bath with sound bowls",
      "The Collective Connection Experience, a guided circle of connection",
      "A mirror affirmation practice to remember who you are",
      "A reflection and release practice to let go of what last year asked of you",
      "The Right Yes Circle: hear it, clear it, say it. Name the yes you're carrying into 2027, and the no that makes room for it",
      "Your Bloom Check and a One Priority plan for the first 90 days of 2027, built around your right yes",
      "Lunch, warm drinks, and time to rest",
      "Free time to enjoy the 10-acre Peace on the Pond estate and its amenities",
      "A take-home gift: Mindful Bloom Reset, an herbal tea blend made by Jadon, plus The Right Yes, a 21-day guide from trying to doing, to keep going at home",
      "Free access to the Wellness Library for 90 days after the event: guided audio, journaling, and readings",
      "A free 20-minute one-on-one follow-up call after the event",
    ],
    serviceIds: [], agreement: false, spots: 20, pool: "reset-circle-dec-2026",
    next: [
      "Your full itinerary, the address, parking, and what to bring will be emailed to you before the event.",
      "Dress warm and comfortable. Part of the day is outdoors, weather permitting.",
      "Coming with a friend? Each person grabs their own seat so we save a spot for both of you.",
      "After the event, book your free 20-minute follow-up call from your guest pass.",
    ],
  }],
};
DEFAULT_EVENTS.push(RESET_CIRCLE);

// Private, guests-only next step for Reset Circle attendees (room code on their printed card)
DEFAULT_EVENTS.push({
  slug: "reset-guests",
  name: "The Reset Circle",
  headline: "Your next step, guest pricing",
  details: "For Reset Circle Retreat guests · through Saturday, February 6",
  endsAt: "2027-02-06T23:59:00-05:00",
  intro: "You named your one priority. Now let's turn it into a real plan for the first 90 days of 2027, together.",
  active: true,
  tiers: [{
    id: "intensive", name: "Q1 Priority Intensive", tagline: "90 minutes to turn your one priority into a real plan.", price: 197, was: 350,
    includes: [
      "A 90-minute one-on-one strategy session, virtual or in person",
      "Your one priority turned into a 90-day plan with weekly actions",
      "Your written plan, saved in your Build & Bloom portal",
      "Guest bonus: a 30-minute check-in at the 45-day mark",
    ],
    serviceIds: ["addon-intensive"], agreement: true, featured: true, spots: 8, pool: "reset-intensive-2026",
    next: [
      "Sign your short service agreement at the top of your portal.",
      "Book your Intensive from your portal. Sessions run in February and March.",
      "Bring your One Priority card from the Reset Circle.",
    ],
  }],
});

// The first Reset Circle class: a pay-what-you-can breath class, the low-ticket way into the community
const BREATH_INCLUDES = [
  "Guided breathwork for beginners. Go at your own pace and do what you can",
  "A short grounding practice to arrive and settle in",
  "A quiet reflection to name what you want more of in 2027",
  "Warm tea and time to connect with the women in the circle",
  "A first look at The Reset Circle community and what's coming next",
];
const BREATH_NEXT = [
  "The address, parking, and what to bring will be emailed to you before the class.",
  "Wear comfortable clothes you can sit and breathe in. Bring a blanket or cushion if you like one.",
  "New to breathwork? Perfect. Every part is guided, and you can rest at any point.",
];
export const RESET_BREATH: EventOffer = {
  slug: "reset-breath",
  name: "Reset Circle Breath",
  image: "/events/reset-circle.jpg",
  access: "guest",
  giftable: true,
  headline: "Reset Circle Breath: your introduction to the circle",
  details: "Saturday, January 16, 2027 · 11:00 AM to 2:00 PM · Peace on the Pond",
  endsAt: "2027-01-15T18:00:00-05:00",
  intro: "Build & Bloom Collective x Peace on the Pond present Reset Circle Breath. The Reset Circle is becoming a monthly community, and this is the first gathering in the series. A gentle, guided breath class for women who carry a lot, offered as an introductory gift to our community. Pay what you can. The suggested price is $35, and no one is turned away for choosing a lower seat. No experience needed.",
  open: true,
  active: true,
  tiers: [
    { id: "full", name: "Full seat", tagline: "The suggested price. Includes guest pricing on the Reset Circle Retreat.", price: 35, featured: true,
      includes: [...BREATH_INCLUDES, "Full-seat bonus: keep the $157 early-bird price on the Jan 30 Reset Circle Retreat, even after it ends"],
      serviceIds: [], agreement: false, spots: 20, pool: "reset-breath-jan-2027",
      next: [...BREATH_NEXT, "Your full-seat bonus: save your Jan 30 Reset Circle Retreat seat at $157 on /event/reset-retreat-guest using the code BREATH."] },
    { id: "supported", name: "Supported seat", tagline: "Pay a little less, receive the same class.", price: 20,
      includes: BREATH_INCLUDES, serviceIds: [], agreement: false, spots: 20, pool: "reset-breath-jan-2027", next: BREATH_NEXT },
    { id: "community", name: "Community seat", tagline: "For when money is tight. You belong here too.", price: 10,
      includes: BREATH_INCLUDES, serviceIds: [], agreement: false, spots: 20, pool: "reset-breath-jan-2027", next: BREATH_NEXT },
  ],
};
DEFAULT_EVENTS.push(RESET_BREATH);

// Private: full-seat breath class guests keep the $157 retreat price after the early bird ends (code BREATH)
export const RESET_RETREAT_GUEST: EventOffer = {
  ...RESET_CIRCLE,
  slug: "reset-retreat-guest",
  name: "The Reset Circle Retreat",
  headline: "The Reset Circle Retreat, breath class guest price",
  open: false,
  tiers: [{ ...RESET_CIRCLE.tiers[0], id: "breath-guest", name: "Breath class guest seat", tagline: "Your full-seat thank-you: the early-bird price, held for you.", price: 157, early: undefined }],
};
DEFAULT_EVENTS.push(RESET_RETREAT_GUEST);

export const eventOpen = (e: EventOffer, now = Date.now()) => e.active !== false && now < new Date(e.endsAt).getTime();
/** The price a guest pays right now */
export const tierPrice = (t: EventTier, now = Date.now()) => (t.early && now < new Date(t.early.until).getTime() ? t.early.price : t.price);
export const earlyOn = (t: EventTier, now = Date.now()) => !!t.early && now < new Date(t.early.until).getTime();
export const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** The Bloom Check: the five-area self-check used in the live activity and on the page */
export const BLOOM_CHECK: { id: string; area: string; statement: string; step: string; tier: string }[] = [
  { id: "money", area: "Money", statement: "I know where my money goes, and I pay myself on purpose.", step: "This week, open one separate account for taxes and move 15% of every deposit into it.", tier: "sprout" },
  { id: "systems", area: "Systems", statement: "My business runs without me holding every detail in my head.", step: "Write down the one task only you know how to do. That is your first system.", tier: "sprout" },
  { id: "people", area: "People", statement: "My team, clients, and partners know what to expect from me, and I from them.", step: "Name the conversation you have been putting off, and put it on the calendar.", tier: "sprout" },
  { id: "capacity", area: "Capacity", statement: "I end most weeks with energy left, not running on empty.", step: "Protect one 90-minute block this week that nobody can book.", tier: "bloom" },
  { id: "direction", area: "Direction", statement: "I know my one priority for the next 90 days.", step: "Finish this sentence and say it out loud: \"By January, I will have...\"", tier: "bloom" },
];

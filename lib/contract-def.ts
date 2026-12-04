/** The contract every client gets automatically. Words in {{DOUBLE BRACES}} are filled in for each client. */

export interface ContractSettings {
  /** send = goes to their portal right away. draft = waits for you to review and send. off = you create agreements by hand. */
  mode: "send" | "draft" | "off";
  /** Hold card payment in the portal until it is signed */
  requiredToPay: boolean;
  /** The state whose law governs the agreement */
  state: string;
  /** Your master template. Empty = use the built-in one. */
  template: string;
  /** The template for event clients (decor, planning, day-of). Empty = use the built-in one. */
  eventTemplate?: string;
}
export const DEFAULT_CONTRACT_SETTINGS: ContractSettings = { mode: "send", requiredToPay: true, state: "Georgia", template: "", eventTemplate: "" };

export const PLACEHOLDERS: [string, string][] = [
  ["{{BRAND}}", "Your business name"],
  ["{{CLIENT}}", "The client or organization name"],
  ["{{DATE}}", "The date the agreement is created"],
  ["{{SCOPE}}", "Their services, from their package"],
  ["{{FEES}}", "Their total, retainer, and price lines"],
  ["{{SERVICE_TERMS}}", "Extra terms that match their services (sessions, operations, workshops, systems builds, and so on)"],
  ["{{STATE}}", "The governing state you set above"],
];
/** Extra fill-ins for the event template */
export const EVENT_PLACEHOLDERS: [string, string][] = [
  ["{{EVENT}}", "The event, e.g. \"your wedding on April 5, 2027 at The Moon on Ponce\""],
  ["{{BALANCE_DUE}}", "When the balance is due: 30 days before the event, with the date"],
  ["{{PAYMENT}}", "Where they send Zelle payments"],
];

/** Lines that start with "# " are section headings. They are numbered automatically, and a section with nothing in it is left out. */
export const DEFAULT_TEMPLATE = `CLIENT SERVICES AGREEMENT

This Client Services Agreement (the "Agreement") is between {{BRAND}} ("we" or "us") and {{CLIENT}} ("you"). It is dated {{DATE}} and takes effect on the date you sign it.

# Services
We will provide the following services:

{{SCOPE}}

Anything not listed here is outside this Agreement. Changes or additions will be agreed in writing, in your client portal or by email, before that work begins. Changes may affect your fees and timeline.

# Fees and payment
{{FEES}}

Payments are made through your client portal or by another method we both agree to. If a payment is more than 14 days late, we may pause the work until the account is current. Because our time is reserved for you, payments are non-refundable once the work they cover has been delivered or the session they cover has taken place.

# Scheduling
Sessions are scheduled through your client portal or by email. Please give at least 24 hours notice to reschedule. A session missed without notice counts as a session used. If we need to reschedule, we will offer you the next available time at no cost.

# Your part
So the work can move, you agree to:
- share the information, documents, and access we need in a reasonable time
- name one person who can make decisions and give approvals
- review drafts and respond within 5 business days
- tell us promptly if something is not working for you

Delays in these may extend the timeline.

# Confidentiality
Each of us will keep the other's non-public business information confidential and use it only for this work. This continues after the Agreement ends. It does not cover information that is already public, that either of us already knew, or that must be disclosed by law.

# What our services are, and are not
Our work is consulting, education, and organizational support. It is not therapy or clinical care, and it is not legal, tax, accounting, human resources compliance, or financial advice. We do not guarantee specific results, because results depend on many factors outside our control. You remain responsible for the decisions you make for your business.

# Ownership of the work
Once they are paid for in full, the final deliverables we create for you are yours. We keep ownership of our methods, frameworks, templates, and tools, including any we share with you, and you may keep using what we share inside your own organization. Please do not resell or distribute our materials outside your organization. We may describe this work in general terms in our portfolio, without sharing your confidential information, unless you ask us in writing not to.

# Terms for your services
{{SERVICE_TERMS}}

# Term and ending the Agreement
This Agreement begins when you sign it and continues until the services are complete, or until either of us ends it. Either of us may end it with 14 days written notice by email. You will owe fees for work completed and sessions held through the end date. The sections on confidentiality, ownership, and limits of liability continue after the Agreement ends.

# Limits of liability
To the extent the law allows, our total liability under this Agreement is limited to the fees you paid us in the three months before the claim arose, and neither of us is liable to the other for indirect or consequential losses, such as lost profits.

# Independent contractor
We are an independent contractor, not your employee, partner, or agent. We are responsible for our own taxes, tools, and insurance.

# General
This Agreement and the proposal in your client portal are the full agreement between us and replace earlier discussions. Changes must be in writing and agreed by both of us. If one part of this Agreement cannot be enforced, the rest still applies. If we disagree, we will first talk it through in good faith, and try mediation before going to court. This Agreement is governed by the laws of the State of {{STATE}}. An electronic signature is as valid as a handwritten one.

By typing your name below, you confirm that you have read this Agreement, that you agree to it, and that you are authorized to sign for {{CLIENT}}.`;

/** The agreement for event clients: decor, planning, and day-of services */
export const EVENT_TEMPLATE = `EVENT SERVICES AGREEMENT

This Event Services Agreement (the "Agreement") is between {{BRAND}} ("we" or "us") and {{CLIENT}} ("you") for {{EVENT}} (the "Event"). It is dated {{DATE}} and takes effect on the date you sign it.

# Our services
We will provide the following services for the Event:

{{SCOPE}}

Anything not listed here is outside this Agreement. Unless your proposal says otherwise, our services do not include live florals, catering, cake, bar service, rentals (such as tables, chairs, tents, and linens beyond those listed), photography, entertainment, permits, security, or coordinating other vendors. Changes or additions will be agreed in writing, in your client portal or by email, before that work begins, and may change your fees.

# Fees and payment
{{FEES}}

All payments are made by Zelle. {{PAYMENT}} We use Zelle so that every dollar goes toward your event and design budget instead of card processing fees. A payment counts as received once it arrives and we confirm it in your client portal.

Your retainer reserves your date and begins the design work. The retainer is non-refundable, because we turn away other work to hold your date. The remaining balance is due {{BALANCE_DUE}}, so that decor can be ordered, received, and prepared in time. If a payment is late, we may pause purchasing and preparation until it is received, and we are not responsible for items that become unavailable or more expensive during that time.

# Your decor budget and contingency
Your decor budget is part of your fee. We use it to purchase or rent the decor for your Event, and you can see every purchase and what remains in your client portal. We will not spend past your decor budget without your written approval. If you add items, request changes after approval, or prices change, we will tell you the cost first, and you may approve the added cost or choose to adjust the plan.

Your contingency is a set amount, included in your fee, for replacements, breakage, items that arrive damaged or do not work, and last-minute needs. This is how the unexpected is handled. Contingency is a flat part of your fee and is not refunded if it is not used.

# Design, mockups, and approvals
We will share mockups of the planned look in your client portal. Mockups show the intended style, colors, and layout, and are not exact photographs of the final pieces. Colors can look different on screens than in person, and items may vary slightly in shade, size, or style based on what is available. When an item is unavailable, we will choose the closest match in keeping with your approved design. Two rounds of changes per space are included. Further changes may carry added fees.

# Planning services
If your services include planning, we will guide the decor and design plan and keep your timeline, purchases, and decisions in your client portal. You make the final decisions for your Event. Unless your proposal says otherwise, you contract with the venue and all other vendors directly, and their services, fees, deposits, and performance are between you and them. We are not responsible for the performance, lateness, or failures of any venue or vendor we do not employ, including vendors we recommend.

# Day-of services
On the day of the Event we will set up the decor as planned, handle any changeover listed in your services, and break down at the end, within the times on your event timeline. You are responsible for making sure we have access to the venue at those times. If access is delayed, or the venue, weather, or another vendor prevents us from setting up as planned, we will adapt the setup as best we can, and we are not responsible for the changes that result. If the Event runs past the planned end time, added time for breakdown may carry an added fee. Please name one point person, other than yourself, for questions on the day.

# Venue, rentals, and rules
You are responsible for the venue's rules on decor, candles, open flame, hanging items, setup and breakdown times, and cleanup, and for any permits the venue or location requires. Rentals contracted by you or the venue, such as tables and chairs, are your responsibility, including counts, delivery, damage, and return. We use LED candles and faux florals wherever we can to keep the setup safe.

# After the Event
Decor purchased with your decor budget belongs to you and goes home with you or your designee at breakdown, unless we agree otherwise in writing. Items from our own collection that we bring or lend remain ours. You are responsible for the replacement cost of any of our items that are lost, damaged, or taken during the Event. Anything left at the venue after breakdown is the responsibility of you and the venue.

# What we are not responsible for
We take great care with every detail, but many things on an event day are outside our control. To the extent the law allows, we are not responsible for, and you agree not to hold us liable for:
- items that break, are damaged, lost, or stolen, or stop working, including lights, candles, electronics, and anything that relies on power or batteries
- weather, temperature, wind, or venue conditions, including power, lighting, access, and layout
- the actions of guests, children, venue staff, or other vendors, including damage they cause
- shipping delays, items that are out of stock or recalled, and price increases
- injury, illness, allergies, or property damage at the Event, unless caused by our own gross negligence or willful misconduct
- any decision you make against our recommendation

The contingency in your budget is there for replacements and the unexpected. Beyond that, we are not responsible for costs that result from things outside our reasonable control.

# Limits of liability
To the extent the law allows, our total liability for any claim connected to this Agreement or the Event is limited to the fees you have paid us. Neither of us is liable to the other for indirect, special, or consequential losses, including lost deposits with other vendors, emotional distress, or loss of enjoyment.

# Your promise to protect us
You agree to defend and hold us harmless from claims, losses, and costs (including reasonable attorney fees) brought by your guests, the venue, or other vendors that arise from the Event, except where caused by our own gross negligence or willful misconduct.

# Insurance
We recommend that you carry event liability insurance, and many venues require it. It is your responsibility to get any insurance the venue requires for your Event.

# Your part
So we can deliver your Event, you agree to:
- give us accurate details, including your guest count, venue information, and timeline
- review mockups and respond to questions within 5 business days
- confirm final details at least 30 days before the Event
- tell us promptly about any change to the date, venue, guest count, or timeline

Delays in these may limit what we can deliver.

# Cancellation and changes of date
If you cancel, the retainer is non-refundable, and amounts already spent from your decor budget are non-refundable, though anything already purchased is yours to keep. If you cancel within 30 days of the Event, the full fee is due. To move your Event to a new date, let us know in writing as soon as possible. We will move your services to the new date once if we are available, and purchases already made carry over. If we are not available on the new date, it is treated as a cancellation.

If we must cancel because of an emergency or something outside our control, we will refund what you have paid us for services not yet delivered, minus amounts already spent on decor that is yours to keep, and we will help you find a replacement. Beyond that refund, we are not liable for the cancellation.

# Events outside anyone's control
Neither of us is responsible for failing to perform because of events outside our reasonable control, such as severe weather, natural disasters, public health orders, government action, power outages, or a venue closing. If such an event prevents the Event from taking place, we will work with you in good faith to move it to a new date.

# Photos
We may photograph our setup and decor and use those photos in our portfolio and on social media. We will not post close-up photos of you or your guests without your permission. If you would rather we not post anything from your Event, let us know in writing.

# Other services
{{SERVICE_TERMS}}

# Independent contractor
We are an independent contractor, not your employee, partner, or agent. We are responsible for our own taxes, tools, and team.

# General
This Agreement and the proposal in your client portal are the full agreement between us and replace earlier discussions. Changes must be in writing and agreed by both of us. If one part of this Agreement cannot be enforced, the rest still applies. If we disagree, we will first talk it through in good faith, and try mediation before going to court. This Agreement is governed by the laws of the State of {{STATE}}. An electronic signature is as valid as a handwritten one.

By typing your name below, you confirm that you have read this Agreement, that you agree to it, including paying by Zelle, and that you are authorized to sign for {{CLIENT}}.`;

/** Extra terms added only when the client's package includes that kind of service */
export const SERVICE_TERMS: { id: string; match: (ids: string[], hasPlan: boolean) => boolean; text: string }[] = [
  { id: "strategy", match: (ids, plan) => plan || ids.some((i) => ["strategy", "integrated", "addon-intensive", "addon-checkin", "addon-offer"].includes(i)),
    text: "Strategy sessions. Sessions are working meetings. We keep shared notes, decisions, and tasks in your client portal so you always have a record. Between sessions we answer email within 2 business days. Unused sessions do not carry past the end of your engagement unless we agree otherwise in writing." },
  { id: "operations", match: (ids) => ids.some((i) => ["operations", "integrated", "addon-sops"].includes(i)),
    text: "Operations and organizing support. You may give us access to your accounts, files, and systems so we can do this work. We will use that access only for the work, and you may remove it at any time. Please share passwords through a secure method and keep your own backups of important records. When the engagement ends, we will hand back or delete access as you direct." },
  { id: "assessment", match: (ids) => ids.includes("org-assessment"),
    text: "Organizational Wellness Assessment. Team survey responses are anonymous. We report results to you as group findings and do not share any individual's answers. The assessment is an organizational review, not a clinical evaluation of any person and not a legal or compliance audit." },
  { id: "training", match: (ids) => ids.some((i) => ["masterclass", "workshops", "addon-team-workshop", "sysadd-training", "sysadd-courses"].includes(i)),
    text: "Workshops and trainings. Materials are for your participants' internal use. Please ask before recording a session. To move a scheduled workshop, give at least 7 days notice. With less notice, the session fee still applies and we will work with you to find a new date." },
  { id: "events", match: (ids) => ids.some((i) => ["events", "addon-dayof"].includes(i) || i.startsWith("evt-")),
    text: "Events. Unless your proposal says otherwise, venues and vendors contract with you directly, and their fees are separate from ours. Date or scope changes within 14 days of an event may carry added costs, which we will confirm with you first." },
  { id: "decor", match: (ids) => ids.some((i) => ["events", "evt-decor", "evt-partial"].includes(i)),
    text: "Event decor and budget. Decor is purchased or rented from the budget shown in your portal, where you can see every purchase and what remains. We will not spend past that budget without your written approval. Mockups show the planned look and layout; final pieces may vary slightly in shade or style based on availability, and we will choose the closest match. Two rounds of changes per space are included. You are responsible for venue rules on decor, candles, and hanging items, and for damage caused by guests. What happens to purchased decor after the event is set out in your proposal." },
  { id: "money", match: (ids) => ids.some((i) => i.startsWith("addon-money-")),
    text: "Money sessions. We help you organize your finances and understand your numbers using the Money tool in your client portal. This is not bookkeeping, accounting, payroll, tax, legal, or investment advice, and we do not prepare or file returns or make payments for you. Please confirm tax amounts, filings, and payroll questions with a licensed CPA, enrolled agent, or bookkeeper. Your Money stays private unless you choose to share it, you choose what we see and for how long, and we can only view it, never change it." },
  { id: "systems", match: (ids) => ids.some((i) => i.startsWith("systems-") || i.startsWith("sysadd-") || i === "addon-care-plan"),
    text: "Systems builds. Your site or system is built on accounts in your name, so you own it. You pay third-party costs directly to those providers, including hosting, your AI assistant subscription, your domain, and payment processing. We use AI-assisted tools in our build process, and we review and test the work before it reaches you. Two rounds of revisions are included. We will fix defects in what we built at no charge if you report them within 30 days of launch. Later changes are covered by a care plan or quoted separately. Third-party services can change or go down in ways we do not control. You are responsible for the content you provide and for making sure your site meets the legal requirements for your business, such as privacy notices. The system is not designed to store protected health information unless we agree to that in writing." },
];

export interface ContractInput { brand: string; client: string; date: string; state: string; scope: string[]; fees: string; serviceIds: string[]; hasPlan: boolean; event?: { what: string; balanceDue: string; payment: string } }

export function buildContract(template: string, x: ContractInput): string {
  // The event template covers events and decor in full, so those short terms are left out of it
  const terms = SERVICE_TERMS.filter((t) => t.match(x.serviceIds, x.hasPlan) && !(x.event && (t.id === "events" || t.id === "decor"))).map((t) => t.text).join("\n\n");
  const fill = (s: string) => s
    .replaceAll("{{EVENT}}", x.event?.what ?? "your event").replaceAll("{{BALANCE_DUE}}", x.event?.balanceDue ?? "no later than 30 days before the event").replaceAll("{{PAYMENT}}", x.event?.payment ?? "")
    .replaceAll("{{BRAND}}", x.brand).replaceAll("{{CLIENT}}", x.client).replaceAll("{{DATE}}", x.date).replaceAll("{{STATE}}", x.state || "Georgia")
    .replaceAll("{{SCOPE}}", x.scope.map((s) => `- ${s}`).join("\n")).replaceAll("{{FEES}}", x.fees).replaceAll("{{SERVICE_TERMS}}", terms);
  const [intro, ...sections] = (template.trim() || DEFAULT_TEMPLATE).split(/^# /m);
  let n = 0;
  const out = [fill(intro).trim()];
  for (const sec of sections) {
    const nl = sec.indexOf("\n");
    const title = (nl === -1 ? sec : sec.slice(0, nl)).trim();
    const body = fill(nl === -1 ? "" : sec.slice(nl + 1)).trim();
    if (!body) continue; // nothing to say for this client, so leave the section out
    out.push(`${++n}. ${title}\n${body}`);
  }
  // A client name that ends in a period ("Co.") should not leave two in a row
  return out.join("\n\n").replace(/([^.])\.\.(?=\s|$)/g, "$1.");
}

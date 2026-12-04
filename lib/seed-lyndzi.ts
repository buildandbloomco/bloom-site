import "server-only";
import { kv } from "./kv";
import { blankClient, getCatalog, getSettings, listClients, saveClient, setClientCode, uniqueSlug } from "./data";
import { generateCode, newId } from "./crypto";
import { getEventPlan, saveEventPlan, upsertRow } from "./eventplans";
import { getProposal, saveProposal } from "./proposals";
import type { Proposal } from "./proposal-def";
import type { EventPlan, Purchase } from "./eventplan-def";
import { getClient } from "./data";

/**
 * One-time: Lyndzi & Noah's event suite and draft proposal (April 5, 2027, The Moon on Ponce).
 * Built from the decor budget and table color plan. The proposal is saved as a draft for you to review and send.
 */
const FLAG = "bb:mig:lyndzi-noah1";
const CORE_ID = "lnoptcore01";
const ENH_ID = "lnoptenhanced01";

const PALETTE: [string, string][] = [
  ["Petal pink", "#f6a6cc"], ["Electric chartreuse", "#b8d936"], ["Deep plum", "#5a164f"], ["Tomato coral", "#ff493f"],
  ["Tangerine", "#ff8b35"], ["Marigold", "#f6d34a"], ["Powder blue", "#a9c9d6"], ["Warm ivory", "#f7ebdd"], ["Chocolate brown", "#632d27"],
];
const hex = (name: string) => PALETTE.find(([n]) => n === name)?.[1] ?? "";

// [space, item, store, qty, total, note]
type Row = [string, string, string, number, number, string];
const CORE: Row[] = [
  ["Ceremony", "Faux anthurium stems (pink, red, plum)", "Amazon", 12, 48, "The sculptural anchor of both ceremony pieces"],
  ["Ceremony", "Faux calla lilies (mixed palette)", "Amazon", 12, 30, ""],
  ["Ceremony", "Faux orchid stems (fuchsia)", "Amazon or Dollar Tree", 8, 32, ""],
  ["Ceremony", "Faux hanging amaranthus (chartreuse)", "Amazon", 8, 40, "The cascading look from the mood board"],
  ["Ceremony", "Faux greenery (monstera, palm, eucalyptus)", "Dollar Tree", 15, 22.5, ""],
  ["Ceremony", "Tall urns or vessels for 2 statement arrangements", "Ross, Burlington, HomeGoods", 2, 50, "Move to the head table and bar for the reception"],
  ["Ceremony", "Floral foam, wire, floral tape", "Dollar Tree / Amazon", 1, 25, ""],
  ["Cocktail hour", "Throw pillows (leopard + bold solids)", "Ross / Burlington", 5, 50, "Dress the venue's benches and seating"],
  ["Cocktail hour", "Leopard throw blanket", "Ross / Burlington", 1, 15, ""],
  ["Cocktail hour", "Small arrangements in thrifted vessels", "Dollar Tree / Ross", 2, 40, ""],
  ["Cocktail hour", "LED lanterns and candle clusters", "Amazon / Dollar Tree", 1, 30, ""],
  ["Reception", "120\" round tablecloths, one per table color", "Amazon", 8, 136, "8 round tables"],
  ["Reception", "90x132\" rectangle tablecloths, one per table color", "Amazon", 7, 126, "7 long tables. Skip if the venue's farm tables stay bare."],
  ["Reception", "Accent table linens (cake, gifts and guest book)", "Amazon", 2, 24, ""],
  ["Reception", "Cloth napkins in 9 colors", "Amazon", 130, 117, "8 per table plus 10 spares"],
  ["Reception", "Glass bud vases", "Dollar Tree", 30, 45, "2 per table, set around the cake stand"],
  ["Reception", "Faux single stems for bud vases", "Dollar Tree / Amazon", 30, 45, ""],
  ["Reception", "LED taper candles", "Amazon", 30, 45, "2 per table. LED keeps heat away from the cakes."],
  ["Reception", "Taper candle holders", "Dollar Tree", 30, 45, ""],
  ["Reception", "Cake stands, one per table", "Dollar Tree", 15, 52.5, "The center of each table; holds that table's cake"],
  ["Reception", "Spray paint and glue for the cake stands", "Dollar Tree / Amazon", 1, 18, ""],
  ["Reception", "Table number cards", "Printed", 15, 7.5, "Sit on the cake stand until dessert, then lifted off when the cake arrives"],
  ["Welcome", "Leopard print tablecloth for the champagne tower table", "Amazon", 1, 25, ""],
  ["Welcome", "Welcome sign, 24x36 foam board", "Staples / Office Depot", 1, 45, ""],
  ["Welcome", "Sign easel", "Amazon", 1, 25, ""],
];
const ENHANCED: Row[] = [
  ["Ceremony", "Aisle arrangements (6 small pieces)", "Dollar Tree / Amazon", 6, 90, "Become reception accents after the ceremony"],
  ["Cocktail hour", "Patterned rug", "Ross / Burlington / HomeGoods", 1, 60, ""],
  ["Cocktail hour", "Accent ottoman or side table", "Ross / Burlington / HomeGoods", 1, 40, ""],
  ["Reception", "Contrasting table runners", "Amazon", 7, 42, ""],
  ["Reception", "Colored glass goblets (plum and pink accents)", "Dollar Tree", 40, 60, "At some place settings, not all"],
  ["Reception", "Floral rings around every cake stand", "Dollar Tree / Amazon", 15, 120, "Short faux blooms and amaranthus around each stand's base"],
  ["Reception", "Cascading cake florals", "Amazon", 1, 30, ""],
  ["Welcome", "Backdrop stand with chartreuse fabric", "Amazon", 1, 60, "The green welcome wall from the mood board"],
  ["", "Restroom baskets", "Dollar Tree", 2, 50, ""],
];
const toPurchase = ([space, item, store, qty, total, note]: Row): Partial<Purchase> => ({ space, item, store, qty, estimate: total, actual: 0, status: "planned", note });

// [table, shape, linen, napkin, note]
const TABLES: [number, string, string, string, string][] = [
  [1, "Round", "Petal pink", "Deep plum", ""], [2, "Long", "Electric chartreuse", "Tangerine", ""], [3, "Round", "Deep plum", "Marigold", ""],
  [4, "Long", "Tomato coral", "Petal pink", ""], [5, "Round", "Tangerine", "Deep plum", ""], [6, "Long", "Marigold", "Tomato coral", ""],
  [7, "Round", "Powder blue", "Tangerine", ""], [8, "Round", "Warm ivory", "Electric chartreuse", "Ivory cake with colorful florals, like the mood board cake"],
  [9, "Long", "Chocolate brown", "Marigold", "A chocolate cake fits this one"], [10, "Round", "Petal pink", "Electric chartreuse", ""],
  [11, "Long", "Electric chartreuse", "Deep plum", ""], [12, "Round", "Deep plum", "Petal pink", ""], [13, "Long", "Tangerine", "Powder blue", ""],
  [14, "Round", "Marigold", "Deep plum", ""], [15, "Long", "Tomato coral", "Electric chartreuse", ""],
];

let running: Promise<void> | null = null;
export function seedLyndziNoah() {
  if (!running) {
    running = (async () => {
      await seedOnce();
      await updateFromHerAnswers();
      await fixCaptions();
      await payInFull();
    })().catch((e) => { running = null; throw e; });
  }
  return running;
}

async function seedOnce() {
  {
    {
      if (await kv().get(FLAG)) return;
      // Never make a second copy
      if ((await listClients()).some((c) => /lyndzi/i.test(c.name))) { await kv().set(FLAG, true); return; }
      await getCatalog(); // makes sure the event services exist first

      const client = blankClient("Lyndzi & Noah", await getSettings());
      client.slug = await uniqueSlug("Lyndzi & Noah");
      client.contactName = "Lyndzi Chesteen";
      client.package.title = "Your wedding decor";
      client.showBooking = false;
      client.nextSteps = [
        "Review your proposal and choose Core or Enhanced",
        "Sign your agreement and pay your retainer to reserve your date",
        "Share your colors, inspiration, and must-haves in your Design Studio",
        "Review your mockups and approve the look for each space",
      ];
      await saveClient(client);
      for (let i = 0; i < 5; i++) { try { await setClientCode(client, generateCode()); break; } catch { /* rare collision */ } }

      const p = await getEventPlan(client.id);
      p.enabled = true;
      p.details = {
        type: "Wedding", title: "Lyndzi & Noah", date: "2027-04-05", time: "Ceremony at 5:00 PM", venue: "The Moon on Ponce",
        address: "368 Ponce De Leon Ave NE, Atlanta, GA 30308", guests: 120, coordinator: "Malarie, M. Redding Weddings", coordinatorContact: "",
        cover: "", welcome: "Thank you for trusting us with your Funky Formal garden party. Everything for your decor lives here, from your first mockup to the last centerpiece.",
      };
      p.spaces = ["Ceremony", "Cocktail hour", "Reception", "Welcome"];
      p.budget = { amount: 1250, label: "Decor budget", note: "Your Core package includes $1,250 for decor. The rest of your investment covers design, sourcing, setup, the ceremony to reception change, and breakdown." };
      p.palette = PALETTE.map(([name, h]) => ({ id: newId(), name, hex: h }));
      p.vibe = ["Colorful", "Modern", "Playful", "Elegant", "Garden"];
      p.brief = {
        mustHaves: "A different color at each table, with a matching cake at each table.\nLeopard print as an accent.\nBold patterns and mixed textures, colorful linens, and interesting tablescapes.\nSculptural faux florals: anthuriums, orchids, calla lilies, and greenery.",
        avoid: "",
        notes: "Funky Formal, a spring garden party. Colorful, playful, eclectic, and elevated. A few impactful details and one cohesive look rather than every inspiration element. Decor should be repurposed between the ceremony, cocktail hour, and reception.",
      };
      for (const r of CORE) upsertRow(p, "purchases", toPurchase(r));
      for (const [n, shape, linen, napkin, note] of TABLES) {
        upsertRow(p, "tables", { name: `Table ${n}`, shape, seats: 8, linen, linenHex: hex(linen), accent: napkin, accentHex: hex(napkin), centerpiece: `${linen} cake on a cake stand, two bud vases, and two LED tapers`, note });
      }
      for (const [day, time, title, detail, who] of [
        ["2027-04-04", "", "Decor drop-off", "Linens, cake stands, florals, and lounge pieces delivered and staged", "Build & Bloom"],
        ["2027-04-05", "7:30 AM", "Setup begins", "Ceremony arrangements, cocktail lounge, welcome area, and reception tables", "Build & Bloom"],
        ["2027-04-05", "4:45 PM", "Doors close for guests", "", ""],
        ["2027-04-05", "5:00 PM", "Ceremony", "", ""],
        ["2027-04-05", "", "Cocktail hour", "Ceremony urns move to the head table and bar", "Build & Bloom"],
        ["2027-04-05", "", "Table cakes come out", "Table number cards are lifted off each stand and the cakes set down", "To confirm with the caterer"],
        ["2027-04-05", "11:00 PM", "Breakdown complete", "", "Build & Bloom"],
      ]) upsertRow(p, "timeline", { day, time, title, detail, who });
      upsertRow(p, "vendors", { role: "Wedding coordinator", name: "M. Redding Weddings", contact: "Malarie", arrival: "", note: "Coordinating the day" });
      for (const [title, owner] of [
        ["Confirm the cake size, and whether the baker provides cake stands", "client"],
        ["Confirm who brings the cakes to the tables, and when", "client"],
        ["Confirm the palette: tomato coral or cherry red, and the neutrals", "client"],
        ["Confirm which rooms in the house are open for cocktail hour", "both"],
        ["Confirm the tables and chairs the venue provides", "both"],
        ["Venue walkthrough", "both"],
        ["Order linens and napkins", "us"],
        ["Make the cake stands", "us"],
      ]) upsertRow(p, "tasks", { title, owner });
      p.onAccept = {
        [CORE_ID]: { label: "Core", budget: 1250, budgetNote: "", purchases: [] },
        [ENH_ID]: { label: "Enhanced", budget: 1850, budgetNote: "Your Enhanced package includes $1,850 for decor. The rest of your investment covers design, sourcing, setup, the ceremony to reception change, and breakdown.", purchases: ENHANCED.map(toPurchase) },
      };
      await saveEventPlan(client.id, p);

      if (!(await getProposal(client.id))) {
        const crew = "Setup, ceremony to reception change, and breakdown";
        const proposal: Proposal = {
          status: "draft", expires: "", sentAt: null, viewedAt: null, acceptedAt: null, acceptedOptionId: "", acceptedName: "", acceptedTitle: "", acceptedIp: "",
          intro: "Thank you for sharing your vision with us. Funky Formal is such a joy to design. Both options below bring your palette, your color-story tables, and your table cakes to life. Enhanced adds more florals, a fuller lounge, and the chartreuse welcome wall.",
          options: [
            {
              id: CORE_ID, name: "Core", recommended: false, serviceIds: ["evt-decor"], retainer: 1000,
              summary: "Statement ceremony florals, color-story tables with a cake at the center of each, a cocktail lounge moment, and the welcome and champagne area.",
              customItems: [
                { title: "Ceremony", detail: "Two statement faux floral arrangements (anthuriums, calla lilies, orchids, and cascading amaranthus) that move to the reception afterward" },
                { title: "Reception tables", detail: "A different linen color at each table to match its cake, napkins in your palette, and bud vase clusters with LED tapers around each cake stand" },
                { title: "Cocktail lounge", detail: "Leopard and bold-colored pillows, a leopard throw, lanterns, and small arrangements" },
                { title: "Welcome and champagne", detail: "A leopard-draped champagne tower table and a welcome sign" },
              ],
              lineItems: [
                { label: "Design, sourcing, and project management", amount: 1000 },
                { label: crew, amount: 450 },
                { label: "Delivery, transport, and supplies", amount: 150 },
                { label: "Contingency (replacements and last-minute needs)", amount: 150 },
                { label: "Decor", amount: 1250 },
              ],
            },
            {
              id: ENH_ID, name: "Enhanced", recommended: false, serviceIds: ["evt-decor"], retainer: 1000,
              summary: "Everything in Core, plus aisle arrangements, the chartreuse welcome wall, a fuller lounge, and floral rings at every table.",
              customItems: [
                { title: "Everything in Core", detail: "" },
                { title: "Ceremony", detail: "Fuller arrangements, plus six aisle arrangements that become reception accents" },
                { title: "Reception tables", detail: "Contrasting runners, plum glass goblet accents, floral rings around every cake stand, and cascading cake florals" },
                { title: "Cocktail lounge", detail: "A patterned rug and an accent ottoman or side table" },
                { title: "Welcome", detail: "A chartreuse backdrop with your names" },
              ],
              lineItems: [
                { label: "Design, sourcing, and project management", amount: 1200 },
                { label: crew, amount: 550 },
                { label: "Delivery, transport, and supplies", amount: 200 },
                { label: "Contingency (replacements and last-minute needs)", amount: 200 },
                { label: "Decor", amount: 1850 },
              ],
            },
          ],
        };
        await saveProposal(client.id, proposal);
      }
      await kv().set(FLAG, true);
    }
  }
}

/**
 * One-time (Dec 4, 2026): Lyndzi's answers. She chose Core with Enhanced as an optional upgrade, set the red to #f2003c,
 * kept powder blue, ivory and chocolate brown as accents, and described the guest path through the house.
 * Edits her live suite in place and keeps anything already changed by hand.
 */
const FLAG2 = "bb:mig:lyndzi-noah2";
const TABLES2: [number, string, string][] = [
  [1, "Petal pink", "Deep plum"], [2, "Electric chartreuse", "Tangerine"], [3, "Deep plum", "Marigold"], [4, "Tomato red", "Petal pink"],
  [5, "Tangerine", "Deep plum"], [6, "Marigold", "Tomato red"], [7, "Tomato red", "Powder blue"], [8, "Petal pink", "Chocolate brown"],
  [9, "Electric chartreuse", "Warm ivory"], [10, "Petal pink", "Electric chartreuse"], [11, "Electric chartreuse", "Deep plum"], [12, "Deep plum", "Petal pink"],
  [13, "Tangerine", "Powder blue"], [14, "Marigold", "Deep plum"], [15, "Tomato red", "Electric chartreuse"],
];
const MAIN = ["Petal pink", "Electric chartreuse", "Deep plum", "Tomato red", "Tangerine", "Marigold"];
const ACCENTS = ["Powder blue", "Warm ivory", "Chocolate brown"];

async function updateFromHerAnswers() {
  if (await kv().get(FLAG2)) return;
  const found = (await listClients()).find((c) => /lyndzi/i.test(c.name));
  if (!found) return; // nothing to update yet; seedOnce makes it
  const client = (await getClient(found.id))!;
  const p: EventPlan = await getEventPlan(client.id);
  const colorHex = (n: string) => (n === "Tomato red" ? "#f2003c" : hex(n));

  // Palette: her exact red, the six main colors first, then the three accents
  for (const sw of p.palette) if (/tomato/i.test(sw.name)) { sw.name = "Tomato red"; sw.hex = "#f2003c"; }
  const rank = (n: string) => { const i = [...MAIN, ...ACCENTS].indexOf(n); return i < 0 ? 99 : i; };
  p.palette.sort((a, b) => rank(a.name) - rank(b.name));

  // Tables: the six main colors carry the linens; accents show up only in napkins
  for (const [n, linen, napkin] of TABLES2) {
    const t = p.tables.find((x) => x.name === `Table ${n}`);
    if (!t) continue;
    Object.assign(t, { linen, linenHex: colorHex(linen), accent: napkin, accentHex: colorHex(napkin), centerpiece: `${linen} 6-inch cake on a cake stand, two bud vases, and two LED tapers`, note: "" });
  }
  for (const t of p.tables) {
    if (/tomato/i.test(t.linen)) { t.linen = "Tomato red"; t.linenHex = "#f2003c"; }
    if (/tomato/i.test(t.accent)) { t.accent = "Tomato red"; t.accentHex = "#f2003c"; }
  }

  // The guest path: ceremony out front, through the house, cocktail hour in the atrium out back
  if (!p.spaces.includes("The house")) p.spaces.splice(Math.max(1, p.spaces.indexOf("Ceremony") + 1), 0, "The house");
  p.vibe = ["Colorful", "Playful", "Garden", "Editorial", "Vintage", "Elegant"];
  p.brief = {
    mustHaves: "Bold patterns and prints.\nSculptural statement florals.\nUnexpected color combinations.\nA different color at each table, with a 6-inch cake at the center of each.\nA mix of long and round tables with interesting patterns, contrasting runners, and different textures.",
    avoid: "Anything that looks overly coordinated or matchy. Powder blue, warm ivory, and chocolate brown stay small: accents and neutrals, not the focus.",
    notes: "A funky, colorful, elevated spring garden party with a retro cocktail lounge feel. Artistic, daring, and fashion-forward.\n\nThe guest path: the ceremony is at the front of the property. Guests then move through the house, where the games, guest book, and other activities are, and out to the atrium behind the house for cocktail hour. Every space should have its own personality while still feeling like one design.\n\nThe main palette is petal pink, electric chartreuse, deep plum, tomato red (#f2003c, a vivid red with a slight cool, pink leaning), tangerine, and marigold.\n\nPersonal florals (bouquets, boutonnieres, and flower girl pieces) should complement the decor. Open to handling them together with the overall floral design.",
  };
  const inspo: [string, string][] = [
    ["https://www.tiktok.com/t/ZPNVWTfHP/", "Powder blue, ivory, and chocolate brown as small, intentional accents"],
    ["https://www.tiktok.com/t/ZPNVWqm7S/", "The tomato red you are looking for"],
    ["https://www.tiktok.com/t/ZPNVWa7pr/", "Same wedding, more of the color details"],
    ["https://www.tiktok.com/t/ZPNVWHTtC/", "Cake inspiration"],
  ];
  for (const [url, caption] of inspo) {
    if (!p.inspiration.some((x) => x.url === url)) p.inspiration.push({ id: newId(), url, kind: "link", caption, by: "client", at: new Date().toISOString() });
  }

  // Purchases: runners move into Core; the house gets its own pieces; cake stands sized for 6-inch cakes
  const has = (item: string) => p.purchases.some((x) => x.item === item);
  for (const x of p.purchases) {
    if (x.status !== "planned") continue;
    if (x.item === "Cake stands, one per table") x.note = "The center of each table. Sized for a 6-inch cake (about an 8-inch plate). Publix does not provide stands.";
    if (x.item === "Throw pillows (leopard + bold solids)") x.note = "Dress the atrium seating for cocktail hour";
  }
  const extra: Row[] = [
    ["Reception", "Contrasting table runners", "Amazon", 7, 42, "Patterned runners on the long tables, in a color that clashes on purpose"],
    ["The house", "Signs for the games, guest book, and the way to the atrium", "Printed", 4, 30, "Matches the welcome sign"],
    ["The house", "Guest book table styling (frame, pens, small arrangement)", "Dollar Tree / Ross", 1, 25, ""],
  ];
  for (const r of extra) if (!has(r[1])) upsertRow(p, "purchases", toPurchase(r));
  const enh = p.onAccept?.[ENH_ID];
  if (enh) enh.purchases = enh.purchases.filter((x) => x.item !== "Contrasting table runners");

  // Checklist: what she answered is done; what is still open is clearer
  const task = (re: RegExp) => p.tasks.find((t) => re.test(t.title));
  for (const re of [/cake size/i, /brings the cakes/i, /confirm the palette/i]) { const t = task(re); if (t) t.done = true; }
  const rooms = task(/which rooms in the house/i);
  if (rooms) Object.assign(rooms, { title: "Map the guest path from the blueprints: front, through the house, to the atrium", owner: "us" });
  const tc = task(/tables and chairs the venue provides/i);
  if (tc) Object.assign(tc, { title: "Get the venue's table and chair count from Malarie (about 100 on hand) and decide what to rent for 120", owner: "both" });
  for (const [title, owner] of [
    ["Upload the house blueprints to the Design Studio", "us"],
    ["Decide: personal florals (bouquets, boutonnieres, flower girl) with the decor, or separately", "client"],
    ["Order the table cakes and your white cake from Publix", "client"],
  ] as const) if (!p.tasks.some((t) => t.title === title)) upsertRow(p, "tasks", { title, owner });

  // Timeline: the walk through the house, and who brings the cakes out
  const cakes = p.timeline.find((t) => /table cakes come out/i.test(t.title));
  if (cakes) { cakes.who = "Bridesmaids and the wedding party"; cakes.detail = "Table number cards are lifted off each stand and the cakes set down"; }
  const ch = p.timeline.find((t) => t.title === "Cocktail hour");
  if (ch) ch.detail = "In the atrium behind the house. Ceremony urns move to the head table and bar.";
  if (!p.timeline.some((t) => /through the house/i.test(t.title))) {
    upsertRow(p, "timeline", { day: "2027-04-05", time: "", title: "Guests move through the house", detail: "Games, the guest book, and activities on the way to the atrium", who: "" });
    const row = p.timeline.pop()!, at = p.timeline.findIndex((t) => t.title === "Cocktail hour");
    p.timeline.splice(at > -1 ? at : p.timeline.length, 0, row);
  }
  p.details.guests = p.details.guests || 120;
  await saveEventPlan(client.id, p);

  // Proposal: Core is her choice, Enhanced stays on the page as an optional upgrade
  const prop = await getProposal(client.id);
  if (prop && prop.status !== "accepted") {
    prop.intro = "Thank you for your answers. They made the vision so clear. You chose Core, so it is ready for you to accept below. If you ever want more impact, Enhanced is here as an optional upgrade, and you can choose it instead.";
    for (const o of prop.options) {
      if (o.id === CORE_ID) {
        Object.assign(o, {
          recommended: true, badge: "Your choice",
          summary: "A funky, elevated spring garden party: statement ceremony florals, a styled path through the house, a retro lounge moment in the atrium, and color-story tables with a cake at the center of each.",
          customItems: [
            { title: "Ceremony", detail: "Two sculptural statement arrangements (anthuriums, calla lilies, orchids, and cascading amaranthus) that move to the reception afterward" },
            { title: "Through the house", detail: "Styled guest book table and signs for the games and the way to the atrium" },
            { title: "Cocktail hour in the atrium", detail: "Leopard and bold-colored pillows, a leopard throw, lanterns, and small arrangements" },
            { title: "Reception tables", detail: "Long and round tables, each in one of your six main colors, with contrasting runners, napkins that clash on purpose, and bud vases and LED tapers around each table's cake" },
            { title: "Welcome and champagne", detail: "A leopard-draped champagne tower table and a welcome sign" },
          ],
        });
      }
      if (o.id === ENH_ID) {
        Object.assign(o, {
          recommended: false, badge: "Optional upgrade",
          summary: "Everything in Core, with more florals and a fuller look: aisle arrangements, the chartreuse welcome wall, a fuller lounge, and floral rings at every table.",
          customItems: [
            { title: "Everything in Core", detail: "" },
            { title: "Ceremony", detail: "Fuller arrangements, plus six aisle arrangements that become reception accents" },
            { title: "Reception tables", detail: "Plum glass goblet accents, floral rings around every cake stand, and cascading cake florals" },
            { title: "Cocktail hour in the atrium", detail: "A patterned rug and an accent ottoman or side table" },
            { title: "Welcome", detail: "A chartreuse backdrop with your names" },
          ],
        });
      }
    }
    await saveProposal(client.id, prop);
  }
  client.nextSteps = [
    "Accept your Core proposal, or choose Enhanced if you would like the upgrade",
    "Sign your agreement and pay your retainer to reserve your date",
    "Share the house blueprints and any more inspiration in your Design Studio",
    "Review your mockups and approve the look for each space",
  ];
  await saveClient(client);
  await kv().set(FLAG2, true);
}

/** One-time: the inspiration captions speak to her, not about her */
async function fixCaptions() {
  const FLAG3 = "bb:mig:lyndzi-noah3";
  if (await kv().get(FLAG3)) return;
  const found = (await listClients()).find((c) => /lyndzi/i.test(c.name));
  if (!found) return;
  const p = await getEventPlan(found.id);
  const fix: Record<string, string> = {
    "The tomato red she is looking for": "The tomato red you are looking for",
    "How the accent colors (powder blue, ivory, chocolate brown) should feel: small and intentional": "Powder blue, ivory, and chocolate brown as small, intentional accents",
  };
  let changed = false;
  for (const i of p.inspiration) if (fix[i.caption]) { i.caption = fix[i.caption]; changed = true; }
  if (changed) await saveEventPlan(found.id, p);
  await kv().set(FLAG3, true);
}

/** One-time: Lyndzi pays her package in full when she accepts, not a retainer and a balance */
async function payInFull() {
  const FLAG4 = "bb:mig:lyndzi-noah4";
  if (await kv().get(FLAG4)) return;
  const found = (await listClients()).find((c) => /lyndzi/i.test(c.name));
  if (!found) return;
  const prop = await getProposal(found.id);
  if (prop && prop.status !== "accepted") {
    for (const o of prop.options) o.retainer = 0;
    await saveProposal(found.id, prop);
  }
  const client = await getClient(found.id);
  if (client && prop?.status !== "accepted") {
    client.investment.retainer = 0;
    client.nextSteps = client.nextSteps.map((s) => (/retainer/i.test(s) ? "Sign your agreement and send your payment by Zelle to reserve your date" : s));
    await saveClient(client);
  }
  await kv().set(FLAG4, true);
}

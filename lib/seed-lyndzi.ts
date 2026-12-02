import "server-only";
import { kv } from "./kv";
import { blankClient, getCatalog, getSettings, listClients, saveClient, setClientCode, uniqueSlug } from "./data";
import { generateCode, newId } from "./crypto";
import { getEventPlan, saveEventPlan, upsertRow } from "./eventplans";
import { getProposal, saveProposal } from "./proposals";
import type { Proposal } from "./proposal-def";
import type { Purchase } from "./eventplan-def";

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
    })().catch((e) => { running = null; throw e; });
  }
  return running;
}

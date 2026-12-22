import type { RawBoard } from "./types";

/** Invented listings, shown only until APPS_SCRIPT_URL is set. */
export const sampleRaw: RawBoard = {
  offer: [
    ["Offer Board (sample)"], [],
    ["30-yr rate", 0.074], ["Down payment %", 0.2], ["PMI %", 0], ["Insurance %", 0.004], ["Max monthly PITI", 3500], [],
    ["Tier", "Property", "MLS #", "Status", "List Price", "DOM", "Bd/Ba", "Fin. Sq Ft", "Sq Ft Note", "Annual Tax", "Eff. Tax %", "HOA/mo", "Est. PITI", "Vs. $3.5k Cap", "Max @ $3.5k", "Fair Value", "Target Offer", "No-Brainer", "Walk-Above", "Trigger", "Key Notes", "Disqualified", "Disqualify Reason", "Disqualified Date"],
    ["Tier 1", "100 Sample St, Wheat Ridge 80033", "SAMPLE-1", "Active", 519000, 41, "3/2", 1720, "Listing says 1,910; county shows 1,720 finished", 2650, 0.0051, 0, "", "", "", 528000, 520000, 495000, 535000, "", "Brick ranch, updated kitchen, original windows"],
    ["Tier 1", "200 Example Ave, Lakewood 80228", "SAMPLE-2", "Under Contract", 549000, 12, "3/3", 1880, "", 3100, 0.0056, 65, "", "", "", 555000, 540000, 515000, 560000, "", "Townhome, backs to open space"],
    ["Tier 2", "300 Placeholder Ct, Golden 80401", "SAMPLE-3", "Active", 575000, 63, "4/2", 2050, "", 4900, 0.0085, 0, "", "", "", 550000, 530000, 505000, 555000, "List ≤ $535k", "Split-level, large lot, dated baths"],
    ["Tier 2", "400 Demo Dr, Lakewood 80227", "SAMPLE-4", "Active", 489000, 28, "3/2", 1540, "Basement bedroom may not have egress", 2400, 0.0049, 0, "", "", "", 492000, 480000, 460000, 500000, "List ≤ $490k", "Quiet street"],
    ["Tier 2", "500 Mockup Way, Denver 80212", "SAMPLE-5", "Disqualified", 610000, 9, "2/1", 1190, "", 3300, 0.0054, 0, "", "", "", 560000, 540000, 520000, 570000, "", "", true, "Over Budget", "2026-01-05"],
  ],
  links: [],
  fit: [
    ["Rank", "Property", "MLS #", "Fit Rating", "Why It Fits (Pros)", "Key Risks / Dealbreakers", "Next Move / Trigger"],
    [1, "100 Sample St", "SAMPLE-1", "Strong Fit", "Under the cap with a true en-suite", "Windows and sewer line age", "Tour this week"],
    [2, "200 Example Ave", "SAMPLE-2", "Good Fit", "Newer systems, open space behind", "HOA rules on rentals", "Ask about a backup offer"],
    [3, "400 Demo Dr", "SAMPLE-4", "Conditional", "Lowest payment on the board", "Basement egress", "Confirm permits"],
    [4, "300 Placeholder Ct", "SAMPLE-3", "Watch Only", "Lot size and garage", "Bath remodels needed", "Wait for a price cut"],
    [5, "500 Mockup Way", "SAMPLE-5", "Poor Fit", "Location", "Too small", ""],
  ],
  log: [
    ["Date", "Item", "Change"],
    ["2026-01-02", "30-yr rate", "Rate moved from 7.10% to 7.40%"],
    ["2026-01-04", "200 Example Ave", "Active to Under Contract"],
    ["2026-01-05", "500 Mockup Way", "Disqualified: Over Budget"],
  ],
};

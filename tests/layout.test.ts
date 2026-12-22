import { expect, it } from "vitest";
import { parseBoard } from "@/lib/parse";
import type { RawBoard } from "@/lib/types";
import { fakeSheet } from "./fake-sheet";

/** Offer Board as the source of truth: rank and fit on the board, plain-text property, in-cell photos. */
function wideSheet() {
  const s = fakeSheet();
  const row = (rank: number, fit: string, property: string, mls: number, status: string, n: number): unknown[] => [
    rank, fit, "Tier 1", property, mls, status, 550000, 8, "3 / 2", 1878, "—", 3247, 0.0059, 0, 3500, 0, 549939, "", 515000, "", 549000,
    "Best Budget Fit — trigger <= $525k or light reno only", `Pros ${n}`, `Risks ${n}`, "Brick ranch", `https://example.com/listing/${n}`,
    {}, `https://photos.example.com/${n}.webp`];
  s.tabs["Offer Board"].splice(8, 99,
    ["Rank", "Fit Rating", "Tier", "Property", "MLS #", "Status", "List Price", "DOM", "Bd/Ba", "Fin. Sq Ft", "Sq Ft Note", "Annual Tax", "Eff. Tax %", "HOA/mo", "Est. PITI", "Vs. $3.5k Cap", "Max @ $3.5k", "Fair Value", "Target Offer", "No-Brainer", "Walk-Above", "Trigger", "Why It Fits (Pros)", "Key Risks", "Key Notes", "Listing URL", "Photo", "Photo URL"],
    row(2, "Good Fit", "1 First St, Golden 80401", 1111111, "Active", 1),
    row(1, "Strong Fit", "2 Second St, Golden 80401", 2222222, "Active", 2));
  const read = () => {
    const raw = s.post({ action: "read" }).data as RawBoard;
    return parseBoard({ ...raw, links: raw.links.map(() => null) }); // plain-text properties
  };
  return { s, read };
}

it("reads links and photos from their URL columns, not the picture column", () => {
  const b = wideSheet().read();
  expect(b.listings[0]).toMatchObject({
    photo: "https://photos.example.com/1.webp", rank: 2, fitRating: "Good Fit", pros: "Pros 1", risks: "Risks 1", homeType: "Ranch", listPrice: 550000,
  });
  expect(b.listings[1].url).toBe("https://example.com/listing/2");
  expect(b.warnings).toEqual([]);
});

it("disqualifies in this layout and keeps the reason after the columns are rebuilt away", () => {
  const { s, read } = wideSheet();
  const before = structuredClone(s.tabs["Offer Board"][9]);
  expect(s.post({ action: "disqualify", key: "1111111", reason: "Loud road" }).ok).toBe(true);
  expect(s.tabs["Offer Board"][9].slice(0, 28)).toEqual(before.map((c, i) => (i === 5 ? "Disqualified" : c)));
  expect(s.tabs["Offer Board"][9].slice(28, 30)).toEqual([true, "Loud road"]);
  for (const r of s.tabs["Offer Board"].slice(8)) r.length = Math.min(r.length, 28);
  const l = read().listings[0];
  expect(l).toMatchObject({ disqualified: true, disqualifyReason: "Loud road" });
  expect(l.disqualifiedDate).toMatch(/^\d{4}-/);
});

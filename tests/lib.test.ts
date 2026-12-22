import { describe, expect, it } from "vitest";
import { getAlerts, previousRate } from "@/lib/alerts";
import { maxPrice, monthlyPiti } from "@/lib/finance";
import { DEFAULTS, parseBoard, toFraction, toNumber, toPrice } from "@/lib/parse";
import { sampleRaw } from "@/lib/sample";

describe("finance", () => {
  it("matches the spreadsheet PMT formula", () => {
    // PMT(0.074/12, 360, -400000) = 2769.53
    expect(monthlyPiti(500_000, { annualTax: 0, hoa: 0 }, { ...DEFAULTS, insPct: 0 })).toBeCloseTo(2769.53, 1);
  });
  it("adds PMI, insurance, tax and HOA", () => {
    const base = monthlyPiti(500_000, { annualTax: 0, hoa: 0 }, { ...DEFAULTS, insPct: 0 });
    const full = monthlyPiti(500_000, { annualTax: 3000, hoa: 50 }, { ...DEFAULTS, pmiPct: 0.006 });
    expect(full - base).toBeCloseTo(200 + 500_000 * 0.004 / 12 + 250 + 50, 6);
  });
  it("max price lands exactly on the cap", () => {
    const a = { ...DEFAULTS, pmiPct: 0.005 };
    const max = maxPrice({ listPrice: 560_000, annualTax: 2800, hoa: 40 }, a);
    expect(monthlyPiti(max, { annualTax: max * 0.005, hoa: 40 }, a)).toBeCloseTo(3500, 6);
  });
  it("handles a zero rate and a cap below fixed costs", () => {
    expect(monthlyPiti(360_000, { annualTax: 0, hoa: 0 }, { rate: 0, downPct: 0, pmiPct: 0, insPct: 0, cap: 1 })).toBeCloseTo(1000);
    expect(maxPrice({ listPrice: 500_000, annualTax: 3000, hoa: 600 }, { ...DEFAULTS, cap: 500 })).toBe(0);
  });
});

describe("cell parsing", () => {
  it("reads money", () => {
    expect(toNumber("$525,000")).toBe(525000);
    expect(toNumber("525k")).toBe(525000);
    expect(toNumber("-$41")).toBe(-41);
    expect(toNumber("n/a")).toBeNull();
    expect(toPrice("DOM 45 or list ≤ $525k")).toBe(525000);
    expect(toPrice("MLS 7654321 back on market")).toBeNull();
    expect(toPrice("$540000")).toBe(540000);
    expect(toPrice("540000")).toBe(540000);
  });
  it("reads percents in every form a Sheet may hold", () => {
    for (const v of [0.074, 7.4, "7.40%"]) expect(toFraction(v, 0.3)).toBeCloseTo(0.074);
    for (const v of [0.004, 0.4, "0.40%"]) expect(toFraction(v, 0.05)).toBeCloseTo(0.004);
    expect(toFraction(0, 0.05)).toBe(0);
  });
});

describe("board", () => {
  const board = parseBoard(sampleRaw);
  it("joins the two tabs and finds zips", () => {
    expect(board.listings).toHaveLength(5);
    expect(board.warnings).toEqual([]);
    expect(board.listings[2]).toMatchObject({ zip: "80401", rank: 4, fitRating: "Watch Only" });
    expect(board.listings[4]).toMatchObject({ disqualified: true, disqualifyReason: "Over Budget" });
  });
  it("matches by street when the fit tab has no MLS column", () => {
    const fit = sampleRaw.fit.map((r) => r.filter((_, i) => i !== 2));
    expect(parseBoard({ ...sampleRaw, fit }).listings.map((l) => l.rank)).toEqual([1, 2, 4, 3, 5]);
  });
  it("warns instead of silently defaulting", () => {
    const offer = sampleRaw.offer.map((r, i) => (i === 2 ? ["30-yr rate", "TBD"] : r));
    expect(parseBoard({ ...sampleRaw, offer }).warnings[0]).toContain("B3");
  });
  it("drops links that are not http", () => {
    const links = sampleRaw.offer.map(() => "javascript:alert(1)");
    expect(parseBoard({ ...sampleRaw, links }).listings[0].url).toBeNull();
  });
});

describe("alerts", () => {
  it("fires each trigger once and skips disqualified listings", () => {
    expect(getAlerts(parseBoard(sampleRaw)).map((a) => a.id)).toEqual(["SAMPLE-1:offer", "SAMPLE-2:contract", "SAMPLE-4:trigger", "rate"]);
  });
  it("needs a move of more than 0.25 points", () => {
    const b = parseBoard(sampleRaw);
    b.log.rows = [["2026-01-02", "30-yr rate", "7.15% to 7.40%"]];
    expect(getAlerts(b).some((a) => a.id === "rate")).toBe(false);
  });
  it("reads a numeric Rate column", () => {
    const log = parseBoard({ ...sampleRaw, log: [["Date", "30-Yr Rate", "Note"], ["2026-01-01", 0.069, ""], ["2026-01-08", 0.074, ""]] }).log;
    expect(log.rows[0][1]).toBe("7.4%");
    expect(previousRate(log, 0.074)).toBeCloseTo(0.069);
  });
});

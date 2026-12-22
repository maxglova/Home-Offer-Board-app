import { expect, it } from "vitest";
import { previousRate } from "@/lib/alerts";
import { parseBoard } from "@/lib/parse";
import { fakeSheet } from "./fake-sheet";

it("rejects a wrong or missing token", () => {
  const s = fakeSheet();
  expect(s.post({ token: "nope", action: "read" })).toEqual({ ok: false, error: "Unauthorized" });
  expect(s.post({ token: undefined, action: "read" }).ok).toBe(false);
});

it("reads values and both kinds of hyperlink", () => {
  const board = parseBoard(fakeSheet().post({ action: "read" }).data);
  expect(board.listings.slice(0, 3).map((l) => l.url)).toEqual(["https://example.com/a", "https://example.com/b", null]);
});

it("disqualifies then restores, touching only its own row", () => {
  const s = fakeSheet();
  const before = structuredClone(s.tabs["Offer Board"]);
  expect(s.post({ action: "disqualify", key: "SAMPLE-1", reason: "=1+1" }).ok).toBe(true);
  const row = s.tabs["Offer Board"][9];
  expect(s.tabs["Offer Board"][8].slice(21)).toEqual(["Disqualified", "Disqualify Reason", "Disqualified Date"]);
  expect([row[3], row[21], row[22]]).toEqual(["Disqualified", true, "'=1+1"]);
  expect(s.tabs["Rate & Change Log"].at(-1)!.slice(1)).toEqual(["100 Sample St, Wheat Ridge 80033", "Disqualified: =1+1"]);
  expect(parseBoard(s.post({ action: "read" }).data).listings[0].disqualified).toBe(true);

  s.post({ action: "restore", key: "SAMPLE-1" });
  expect([row[3], ...row.slice(21)]).toEqual(["Active", false, "", ""]);
  expect(s.tabs["Offer Board"][8]).toHaveLength(24);
  s.tabs["Offer Board"].forEach((r, i) => i !== 8 && i !== 9 && expect(r).toEqual(before[i]));
  expect(row.slice(0, 21)).toEqual(before[9]);
});

it("writes nothing when the row is gone or Status rejects the value", () => {
  expect(fakeSheet().post({ action: "disqualify", key: "gone", reason: "x" }).error).toContain("no longer");
  const s = fakeSheet(true);
  const before = structuredClone(s.tabs);
  expect(s.post({ action: "disqualify", key: "SAMPLE-1", reason: "x" }).ok).toBe(false);
  expect(s.tabs).toEqual(before);
});

it("handles a log with several rate benchmarks and prior/new columns", () => {
  const s = fakeSheet();
  s.tabs["Rate & Change Log"].splice(0, 99,
    ["Date", "Category", "Property / Benchmark", "Prior Value", "New Value", "Delta", "Trigger Fired?", "Notes", "Source"],
    ["2026-01-02", "Mortgage Rate", "Daily 30-Yr Fixed (Primary)", 0.071, 0.074, 0.003, "No", "", "A"],
    ["2026-01-02", "Mortgage Rate", "Weekly 30-Yr Fixed", 0.0723, 0.0732, 0.0009, "No", "", "B"]);
  const board = parseBoard(s.post({ action: "read" }).data);
  expect(board.log.rows[1][4]).toBe("7.40%");
  expect(previousRate(board.log, 0.074)).toBeCloseTo(0.071);
  s.post({ action: "disqualify", key: "SAMPLE-1", reason: "Over Budget" });
  expect(s.tabs["Rate & Change Log"].at(-1)!.slice(1)).toEqual(
    ["Status Change", "100 Sample St, Wheat Ridge 80033", "Active", "Disqualified", "", "", "Disqualified: Over Budget", "Offer Board app"]);
});

it("treats a lone dash as an empty cell", () => {
  const s = fakeSheet();
  s.tabs["Offer Board"][9][8] = "—";
  expect(parseBoard(s.post({ action: "read" }).data).listings[0].sqftNote).toBe("");
});

it("reads date cells even when the Sheet reports no time zone", () => {
  const s = fakeSheet();
  s.post({ action: "disqualify", key: "SAMPLE-1", reason: "Over Budget" });
  s.tabs["Offer Board"][9][23] = new Date("2026-01-09T00:00:00Z");
  expect(parseBoard(s.post({ action: "read" }).data).listings[0].disqualifiedDate).toBe("2026-01-09");
});

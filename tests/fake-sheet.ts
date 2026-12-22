import { readFileSync } from "node:fs";
import { createContext, runInContext } from "node:vm";
import { sampleRaw } from "@/lib/sample";

type Grid = unknown[][];

/** Runs the real Code.gs against an in-memory spreadsheet. */
export function fakeSheet(strictStatus = false) {
  const offer: Grid = sampleRaw.offer.map((r) => [...r].slice(0, 21));
  offer.slice(8).forEach((r) => { while (r.length < 21) r.push(""); });
  const tabs: Record<string, Grid> = {
    "Offer Board": offer,
    "Best-to-Worst Fit": sampleRaw.fit.map((r) => [...r]),
    "Rate & Change Log": sampleRaw.log.map((r) => [...r]),
  };
  let columns = 21;
  const sheet = (g: Grid) => ({
    getDataRange: () => {
      const width = Math.max(...g.map((r) => r.length));
      const values = () => g.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
      const shown = (c: unknown) => (typeof c === "number" && c < 1 ? (c * 100).toFixed(2) + "%" : c instanceof Date ? c.toISOString().slice(0, 10) : String(c));
      return { getValues: values, getDisplayValues: () => values().map((r) => r.map(shown)) };
    },
    getMaxColumns: () => (columns = Math.max(columns, ...g.map((r) => r.length))),
    insertColumnAfter: () => { columns++; },
    appendRow: (r: unknown[]) => { g.push(r); },
    getRange: (r: number, c: number) => ({
      setValue(v: unknown) {
        if (c > columns) throw new Error("Out of bounds");
        if (strictStatus && v === "Disqualified" && c === 4) throw new Error("Violates data validation");
        g[r - 1][c - 1] = v;
      },
      getFormulas: () => g.map((_, i) => [i === 9 ? '=HYPERLINK("https://example.com/a","x")' : ""]),
      getRichTextValues: () => g.map((_, i) => [{ getLinkUrl: () => (i === 10 ? "https://example.com/b" : null), getRuns: () => [] }]),
    }),
  });
  const ctx = createContext({
    SpreadsheetApp: { flush() {}, getActiveSpreadsheet: () => ({ getSpreadsheetTimeZone: () => null, getSheetByName: (n: string) => (tabs[n] ? sheet(tabs[n]) : null) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => "secret" }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { formatDate: (d: Date, zone: unknown) => { if (typeof zone !== "string") throw new Error("Invalid argument: timeZone"); return d.toISOString().slice(0, 10); } },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (s: string) => ({ setMimeType: () => s }) },
  });
  runInContext(readFileSync(new URL("../apps-script/Code.gs", import.meta.url), "utf8"), ctx);
  const raw = (contents: string): string => (ctx as { doPost: (e: unknown) => string }).doPost({ postData: { contents } });
  return { tabs, raw, post: (body: object) => JSON.parse(raw(JSON.stringify({ token: "secret", ...body }))) };
}

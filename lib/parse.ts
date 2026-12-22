import { typeFromNotes, webUrl } from "./media";
import type { Assumptions, Board, Cell, ChangeLog, Listing, RawBoard } from "./types";

const norm = (v: Cell | undefined) => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Trimmed text. A lone dash is how the Sheet marks an empty cell. */
const text = (v: Cell | undefined) => String(v ?? "").trim().replace(/^[—–-]$/, "");

/** Reads 525000, "$525,000", "$525k" or "≤ $0.5M". Returns the first number found. */
export function toNumber(v: Cell | undefined): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const m = text(v).match(/(-?)\$?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*([km])?\b/i);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, "")) * ({ k: 1e3, m: 1e6 }[m[3]?.toLowerCase()] ?? 1);
  return m[1] ? -n : n;
}

/** First amount in the text large enough to be a home price ("Drops below $525k" -> 525000). */
export function toPrice(v: Cell | undefined): number | null {
  for (const m of text(v).matchAll(/\d[\d,]*(?:\.\d+)?\s*[km]?\b/gi)) {
    // A run of bare digits inside a sentence may be an MLS number. Prices carry a $, comma or k/m.
    const found = m[0].trim();
    const bare = /^\d+$/.test(found) && text(v)[m.index - 1] !== "$" && text(v) !== found;
    const n = bare ? null : toNumber(found);
    if (n !== null && n >= 50_000) return n;
  }
  return null;
}

/**
 * Percent cell to fraction. Sheets returns 0.074 for a percent-formatted 7.40%, but the cell may
 * also hold 7.4 or "7.40%". `maxFraction` is the largest value that can plausibly be a fraction.
 */
export function toFraction(v: Cell | undefined, maxFraction: number): number | null {
  const n = toNumber(v);
  if (n === null) return null;
  return text(v).includes("%") || n > maxFraction ? n / 100 : n;
}

function findHeader(grid: Cell[][], required: string[]): number {
  return grid.findIndex((row) => {
    const cells = row.map(norm);
    return required.every((r) => cells.includes(r));
  });
}

function reader(header: Cell[]) {
  const names = header.map(norm);
  return (row: Cell[], ...aliases: string[]): Cell | undefined => {
    for (const a of aliases) {
      let i = names.indexOf(a);
      if (i < 0) i = names.findIndex((n) => n.startsWith(a));
      if (i >= 0) return row[i];
    }
    return undefined;
  };
}

const money = (v: Cell | undefined) =>
  typeof v === "number" ? "$" + Math.round(v).toLocaleString("en-US") : text(v);

export const DEFAULTS: Assumptions = { rate: 0.074, downPct: 0.2, pmiPct: 0, insPct: 0.004, cap: 3500 };

function parseAssumptions(offer: Cell[][], warnings: string[]): Assumptions {
  const b = (row: number) => offer[row - 1]?.[1];
  const read = {
    rate: toFraction(b(3), 0.3),
    downPct: toFraction(b(4), 1),
    pmiPct: toFraction(b(5), 0.05),
    insPct: toFraction(b(6), 0.05),
    cap: toNumber(b(7)),
  };
  const cells = { rate: "B3 rate", downPct: "B4 down payment", pmiPct: "B5 PMI", insPct: "B6 insurance", cap: "B7 cap" };
  const out = { ...DEFAULTS };
  for (const k of Object.keys(out) as (keyof Assumptions)[]) {
    if (read[k] === null) warnings.push(`Offer Board ${cells[k]} is not a number, so the built-in default is used.`);
    else out[k] = read[k]!;
  }
  return out;
}

interface Fit {
  mls: string;
  property: string;
  rank: number | null;
  rating: string;
  pros: string;
  risks: string;
  next: string;
}

function parseFit(grid: Cell[][], warnings: string[]): Fit[] {
  const h = findHeader(grid, ["rank", "fitrating"]);
  if (h < 0) {
    warnings.push("No Rank / Fit Rating header row found on Best-to-Worst Fit, so listings are unranked.");
    return [];
  }
  const get = reader(grid[h]);
  return grid
    .slice(h + 1)
    .map((r) => ({
      mls: norm(get(r, "mls")),
      property: norm(get(r, "property", "address", "listing")),
      rank: toNumber(get(r, "rank")),
      rating: text(get(r, "fitrating")),
      pros: text(get(r, "whyitfits", "pros")),
      risks: text(get(r, "keyrisks", "risks")),
      next: text(get(r, "nextmove")),
    }))
    .filter((f) => f.mls || f.property);
}

function matchFit(fits: Fit[], mls: string, property: string): Fit | undefined {
  const m = norm(mls);
  const p = norm(property);
  return (
    (m && fits.find((f) => f.mls === m)) ||
    fits.find((f) => f.property === p) ||
    // One tab may leave off the city and zip. Eight characters is enough for number plus street.
    fits.find((f) => Math.min(f.property.length, p.length) >= 8 && (f.property.startsWith(p) || p.startsWith(f.property)))
  );
}

function parseLog(grid: Cell[][]): ChangeLog {
  const filled = grid.filter((r) => r.some((c) => text(c)));
  const h = filled.findIndex((r) => r.filter((c) => text(c)).length >= 2 && r.some((c) => norm(c).startsWith("date")));
  const headers = h >= 0 ? filled[h].map(text) : [];
  const rows = filled.slice(h + 1).map((r) =>
    // Percent-formatted rate cells arrive as bare fractions.
    r.map((c, i) => (typeof c === "number" && c > 0 && c < 0.3 && /rate/i.test(headers[i] ?? "") ? +(c * 100).toFixed(3) + "%" : text(c))),
  );
  const d = Math.max(0, headers.findIndex((x) => norm(x).startsWith("date")));
  const time = (r: string[]) => Date.parse(r[d]);
  // Newest first. Undated logs keep the Sheet's order.
  if (rows.every((r) => !Number.isNaN(time(r)))) {
    const indexed = rows.map((r, i) => ({ r, i }));
    indexed.sort((a, b) => time(b.r) - time(a.r) || b.i - a.i);
    return { headers, rows: indexed.map((x) => x.r) };
  }
  return { headers, rows };
}

/** Recovers the reason and date when the Offer Board was rebuilt without its disqualify columns. */
function reasonFromLog(log: ChangeLog, l: Listing): Partial<Listing> {
  for (const row of log.rows) {
    const reason = row.map((c) => c.match(/Disqualified: (.+)/s)?.[1]).find(Boolean);
    if (!reason || !row.some((c) => c.includes(l.property))) continue;
    const date = log.headers.findIndex((x) => norm(x).startsWith("date"));
    return { disqualifyReason: reason, disqualifiedDate: l.disqualifiedDate || (row[date] ?? "") };
  }
  return {};
}

export function parseBoard(raw: RawBoard, source: Board["source"] = "sheet"): Board {
  const warnings: string[] = [];
  const h = findHeader(raw.offer, ["property", "status"]);
  if (h < 0) throw new Error("No header row with Property and Status was found on the Offer Board tab.");
  const get = reader(raw.offer[h]);
  const fits = parseFit(raw.fit, warnings);
  const listings: Listing[] = [];

  raw.offer.slice(h + 1).forEach((r, i) => {
    const property = text(get(r, "property"));
    const mls = text(get(r, "mls"));
    const listPrice = toNumber(get(r, "listprice"));
    if (!property || (!mls && listPrice === null)) return; // blank or footnote row
    const fit = matchFit(fits, mls, property);
    // The Offer Board wins when it carries its own rank and fit columns.
    const rank = toNumber(get(r, "rank")) ?? fit?.rank ?? null;
    const pros = text(get(r, "whyitfits", "pros")) || (fit?.pros ?? "");
    const risks = text(get(r, "keyrisks", "risks")) || (fit?.risks ?? "");
    if (fits.length && !fit && rank === null) warnings.push(`${property} has no matching row on Best-to-Worst Fit.`);
    const status = text(get(r, "status"));
    const annualTax = toNumber(get(r, "annualtax"));
    listings.push({
      key: mls || property,
      property,
      url: webUrl(raw.links[h + 1 + i] ?? "") ?? webUrl(text(get(r, "listingurl", "listinglink"))),
      zip: property.match(/\b80\d{3}\b/g)?.at(-1) ?? null,
      mls,
      tier: text(get(r, "tier")),
      homeType: text(get(r, "hometype", "propertytype")) || typeFromNotes(text(get(r, "keynotes")), pros, risks),
      // A plain "Photo" column may hold an in-cell picture, which has no address to read.
      photo: webUrl(text(get(r, "photourl", "imageurl", "photo", "image"))),
      status,
      listPrice,
      dom: toNumber(get(r, "dom")),
      bdBa: text(get(r, "bdba")),
      sqft: typeof get(r, "finsqft") === "number" ? Number(get(r, "finsqft")).toLocaleString("en-US") : text(get(r, "finsqft")),
      sqftNote: text(get(r, "sqftnote")),
      annualTax,
      effTax: toFraction(get(r, "efftax"), 0.05) ?? (annualTax !== null && listPrice ? annualTax / listPrice : null),
      hoa: toNumber(get(r, "hoa")) ?? 0,
      fairValue: money(get(r, "fairvalue")),
      targetOffer: money(get(r, "targetoffer")),
      noBrainer: money(get(r, "nobrainer")),
      walkAbove: money(get(r, "walkabove")),
      trigger: money(get(r, "trigger")),
      keyNotes: text(get(r, "keynotes")),
      rank,
      fitRating: text(get(r, "fitrating")) || (fit?.rating ?? ""),
      pros,
      risks,
      nextMove: fit?.next ?? "",
      disqualified: norm(status) === "disqualified" || norm(get(r, "disqualified")) === "true",
      disqualifyReason: text(get(r, "disqualifyreason")),
      disqualifiedDate: text(get(r, "disqualifieddate")),
    });
  });

  const log = parseLog(raw.log);
  for (const l of listings) if (l.disqualified && !l.disqualifyReason) Object.assign(l, reasonFromLog(log, l));
  return { source, streetView: false, version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "local", assumptions: parseAssumptions(raw.offer, warnings), listings, log, warnings };
}

import { toPrice } from "./parse";
import type { Board, ChangeLog, Listing } from "./types";

export interface Alert {
  id: string;
  title: string;
  detail: string;
  url: string | null;
}

const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const pct = (n: number) => (n * 100).toFixed(2) + "%";
export const isTier = (l: Listing, n: 1 | 2) => new RegExp(`^\\D*${n}\\b`).test(l.tier);

/**
 * The most recent mortgage rate in the log that differs from the current one. When the log tracks
 * several benchmarks, only the one marked primary is comparable with the model rate.
 */
export function previousRate(log: ChangeLog, current: number): number | null {
  const primary = log.rows.filter((r) => r.some((c) => /\(primary\)/i.test(c)));
  for (const row of primary.length ? primary : log.rows) {
    const line = row.map((c, i) => (/rate/i.test(log.headers[i] ?? "") ? `rate ${c}` : c)).join(" ");
    if (!/\brate\b|30-?\s?ye?a?r/i.test(line) || /tax/i.test(line)) continue;
    const found = [...line.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1]) / 100);
    const prior = found.filter((r) => r > 0.02 && r < 0.15 && Math.abs(r - current) > 1e-6);
    if (prior.length) return prior.at(-1)!;
  }
  return null;
}

export function getAlerts(board: Board): Alert[] {
  const alerts: Alert[] = [];
  const add = (l: Listing, why: string, title: string, detail: string) =>
    alerts.push({ id: `${l.key}:${why}`, title: `${l.property}: ${title}`, detail, url: l.url });

  for (const l of board.listings) {
    if (l.disqualified || /sold|closed|withdrawn|expired/i.test(l.status)) continue;
    const offer = toPrice(l.targetOffer);
    const trigger = toPrice(l.trigger);
    if (isTier(l, 1) && /under contract|pending/i.test(l.status))
      add(l, "contract", `now ${l.status.toLowerCase()}`, l.nextMove || "Tier 1 listing is off the open market.");
    if (l.listPrice === null) continue;
    if (isTier(l, 1) && offer !== null && l.listPrice <= offer)
      add(l, "offer", "list price is at or below target offer", `List ${usd(l.listPrice)}, target ${usd(offer)}.`);
    if (isTier(l, 2) && trigger !== null && l.listPrice <= trigger)
      add(l, "trigger", "list price hit its trigger", `List ${usd(l.listPrice)}, trigger ${usd(trigger)}.`);
  }

  const now = board.assumptions.rate;
  const before = previousRate(board.log, now);
  if (before !== null && Math.abs(now - before) > 0.0025 + 1e-9)
    alerts.push({
      id: "rate",
      title: `30-yr rate ${now > before ? "rose" : "fell"} ${pct(Math.abs(now - before)).replace("%", "")} points`,
      detail: `${pct(before)} to ${pct(now)}. Recheck target offers.`,
      url: null,
    });
  return alerts;
}

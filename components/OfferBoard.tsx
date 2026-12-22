"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { getAlerts, isTier } from "@/lib/alerts";
import { monthlyPiti } from "@/lib/finance";
import type { Assumptions, Board, Listing } from "@/lib/types";
import { BudgetBar } from "./BudgetBar";
import { COLUMNS, ListingRow, PropertyLink } from "./ListingRow";

const ZIPS = ["80033", "80227", "80401", "80228", "80212"];
const SORTS = { rank: "Rank", piti: "Monthly PITI", price: "Price", dom: "Days on market", tax: "Effective tax" };
type Sort = keyof typeof SORTS;
type Tab = "active" | "disqualified" | "log";
const NO_FILTERS = { tier: "", fit: "", zip: "", maxPiti: "" };

const select = "rounded border border-line bg-panel px-2 py-1.5 text-sm";
const empty = "px-4 py-12 text-center text-soft";
const byNumber = (a: number | null, b: number | null) => (a ?? Infinity) === (b ?? Infinity) ? 0 : (a ?? Infinity) - (b ?? Infinity);

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new Error(json?.error ?? `The server answered ${res.status}.`);
  return json;
}

export function OfferBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  const [whatIf, setWhatIf] = useState<Assumptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("active");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<Sort>("rank");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBoard(await request<Board>("/api/board"));
      setError("");
    } catch (e) {
      setError(`Could not load the Sheet. ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => void load(), [load]);

  const a = whatIf ?? board?.assumptions;
  const alerts = useMemo(() => (board ? getAlerts(board) : []), [board]);
  // Array.sort is stable, so unranked listings keep the Sheet's order at the bottom.
  const active = useMemo(
    () => (board?.listings ?? []).filter((l) => !l.disqualified).sort((x, y) => byNumber(x.rank, y.rank)).map((listing, i) => ({ listing, position: i + 1 })),
    [board],
  );
  const removed = useMemo(
    () => (board?.listings ?? []).filter((l) => l.disqualified).sort((x, y) => y.disqualifiedDate.localeCompare(x.disqualifiedDate)),
    [board],
  );

  async function change(listing: Listing, action: "disqualify" | "restore", reason = "") {
    const patch = (p: Partial<Listing>) =>
      setBoard((b) => b && { ...b, listings: b.listings.map((l) => (l.key === listing.key ? { ...l, ...p } : l)) });
    const off = action === "disqualify";
    setError("");
    setSaving((s) => [...s, listing.key]);
    patch({ disqualified: off, disqualifyReason: reason, status: off ? "Disqualified" : "Active", disqualifiedDate: "" });
    try {
      const { date } = await request<{ date: string }>("/api/listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, key: listing.key, reason }),
      });
      if (off) patch({ disqualifiedDate: date });
      // The write also added a log row. Reading it back is best effort: the change itself is saved.
      if (board?.source === "sheet")
        request<Board>("/api/board").then((fresh) => setBoard((b) => b && { ...b, log: fresh.log }), () => {});
    } catch (e) {
      patch(listing);
      setError(`${listing.property} was put back because the Sheet did not confirm the change. ${(e as Error).message}`);
    } finally {
      setSaving((s) => s.filter((k) => k !== listing.key));
    }
  }

  if (!board || !a)
    return (
      <main className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold">Offer Board</h1>
        <p role="status" className="mt-3 text-soft">{loading ? "Loading the Sheet…" : error}</p>
        {!loading && <button onClick={load} className="mt-4 rounded bg-brand px-4 py-2 font-semibold text-white">Try again</button>}
      </main>
    );

  const piti = (l: Listing) => (l.listPrice === null ? null : monthlyPiti(l.listPrice, l, a));
  const limit = Number(filters.maxPiti.replace(/[$,\s]/g, "")) || Infinity;
  const value: Record<Sort, (l: Listing) => number | null> = {
    rank: () => 0, piti, price: (l) => l.listPrice, dom: (l) => l.dom, tax: (l) => l.effTax,
  };
  const shown = active
    .filter(({ listing: l }) =>
      (!filters.tier || isTier(l, Number(filters.tier) as 1 | 2)) &&
      (!filters.fit || l.fitRating === filters.fit) &&
      (!filters.zip || l.zip === filters.zip) &&
      (limit === Infinity || (piti(l) ?? Infinity) <= limit))
    .sort((x, y) => byNumber(value[sort](x.listing), value[sort](y.listing)));
  const fits = [...new Set(active.map((x) => x.listing.fitRating).filter(Boolean))];
  const zips = [...new Set([...ZIPS, ...active.flatMap((x) => x.listing.zip ?? [])])];
  const set = (k: keyof typeof NO_FILTERS) => (e: { target: { value: string } }) => setFilters({ ...filters, [k]: e.target.value });
  const tabs: [Tab, string][] = [["active", `Active (${active.length})`], ["disqualified", `Disqualified (${removed.length})`], ["log", "Change log"]];

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-4 py-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">Offer Board</h1>
        <button onClick={load} disabled={loading || saving.length > 0} className="rounded border border-line bg-panel px-3 py-1.5 text-sm font-medium hover:bg-page">
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {board.source === "sample" && (
        <p className="rounded-lg border border-brand/30 bg-panel p-3 text-sm">
          <strong>Sample data.</strong> These listings are invented. Connect your Sheet to see the real ones; changes made here are not saved.
        </p>
      )}
      {error && <p role="alert" className="rounded-lg bg-bad-bg p-3 text-sm text-bad">{error}</p>}
      {alerts.length > 0 && (
        <section aria-label="Alerts" className="rounded-lg border border-warn/40 bg-warn-bg text-warn">
          <ul className="divide-y divide-warn/20">
            {alerts.map((x) => (
              <li key={x.id} className="px-4 py-2 text-sm">
                {x.url ? <a href={x.url} target="_blank" rel="noreferrer" className="font-semibold underline">{x.title}</a> : <strong className="font-semibold">{x.title}</strong>}{" "}
                {x.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      <BudgetBar base={board.assumptions} value={a} onChange={(v) => setWhatIf(v === board.assumptions ? null : v)} />

      {board.warnings.length > 0 && (
        <details className="rounded-lg border border-line bg-panel px-4 py-3 text-sm">
          <summary className="font-medium">Sheet items to check ({board.warnings.length})</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-soft">{board.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        </details>
      )}

      <div>
        <nav aria-label="Views" className="flex gap-1">
          {tabs.map(([id, label]) => (
            <button
              key={id} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}
              className={`rounded-t-lg px-3 py-2 text-sm font-semibold sm:px-4 ${tab === id ? "bg-panel text-ink" : "text-soft hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </nav>

        <section className="rounded-b-lg rounded-tr-lg bg-panel shadow-sm">
          {tab === "active" && (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
                <select aria-label="Tier" className={select} value={filters.tier} onChange={set("tier")}>
                  <option value="">All tiers</option><option value="1">Tier 1</option><option value="2">Tier 2</option>
                </select>
                <select aria-label="Fit rating" className={select} value={filters.fit} onChange={set("fit")}>
                  <option value="">All fit ratings</option>{fits.map((f) => <option key={f}>{f}</option>)}
                </select>
                <select aria-label="Zip" className={select} value={filters.zip} onChange={set("zip")}>
                  <option value="">All zips</option>{zips.map((z) => <option key={z}>{z}</option>)}
                </select>
                <input aria-label="Max monthly PITI" inputMode="numeric" placeholder="Max PITI" className={`${select} w-28`} value={filters.maxPiti} onChange={set("maxPiti")} />
                {Object.values(filters).some(Boolean) && (
                  <button className="px-2 py-1.5 text-sm font-medium text-brand underline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</button>
                )}
                <label className="flex items-center gap-2 text-sm text-soft sm:ml-auto">
                  Sort by
                  <select className={`${select} text-ink`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
              </div>
              <div aria-hidden className={`hidden gap-x-3 border-b border-line px-4 py-2 text-xs font-medium text-soft xl:grid ${COLUMNS}`}>
                <span className="text-center">Rank</span><span>Property</span>
                {["List price", "PITI / mo", "Vs. cap", "Eff. tax", "DOM", "Target offer", ""].map((h, i) => <span key={i} className="text-right">{h}</span>)}
              </div>
              {shown.length ? (
                <ol>
                  {shown.map(({ listing, position }) => (
                    <ListingRow
                      key={listing.key} listing={listing} photo={listing.photo ?? (board.streetView ? `/api/street-view?address=${encodeURIComponent(listing.property)}` : null)} position={position} assumptions={a}
                      saving={saving.includes(listing.key)} onDisqualify={(r) => change(listing, "disqualify", r)}
                    />
                  ))}
                </ol>
              ) : (
                <p className={empty}>{active.length ? "No listings match these filters." : "No active listings on the Offer Board."}</p>
              )}
            </>
          )}

          {tab === "disqualified" && (removed.length ? (
            <ul>
              {removed.map((l) => (
                <li key={l.key} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-4 py-4 last:border-0">
                  <div className="min-w-0 flex-1 basis-60">
                    <PropertyLink listing={l} />
                    <p className="mt-0.5 text-sm text-soft">{l.disqualifyReason || "No reason recorded"}</p>
                  </div>
                  <span className="text-sm text-soft">{l.disqualifiedDate || (saving.includes(l.key) ? "Saving…" : "No date")}</span>
                  <button disabled={saving.includes(l.key)} onClick={() => change(l, "restore")} className="rounded border border-line px-3 py-1.5 text-sm font-medium hover:bg-page">
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className={empty}>Nothing disqualified yet.</p>)}

          {tab === "log" && (board.log.rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                {board.log.headers.length > 0 && (
                  <thead><tr className="border-b border-line text-soft">{board.log.headers.map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
                )}
                <tbody>
                  {board.log.rows.map((r, i) => (
                    <tr key={i} className="border-b border-line align-top last:border-0">
                      {r.map((c, j) => <td key={j} className="whitespace-pre-line px-4 py-3 first:whitespace-nowrap">{c}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className={empty}>The Rate &amp; Change Log tab is empty.</p>)}
        </section>
      </div>
      <footer className="text-xs text-soft">
        Version {board.version}. Photo links found in the Sheet: {board.listings.filter((l) => l.photo).length} of {board.listings.length}.
      </footer>
    </main>
  );
}

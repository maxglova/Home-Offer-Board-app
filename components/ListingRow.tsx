"use client";
import { useState, type ReactNode } from "react";
import { isTier } from "@/lib/alerts";
import { maxPrice, monthlyPiti } from "@/lib/finance";
import type { Assumptions, Listing } from "@/lib/types";
import { DisqualifyButton } from "./DisqualifyButton";
import { pct, usd } from "./format";

const HIGH_TAX = 0.008;
export const COLUMNS = "lg:grid-cols-[2.5rem_minmax(0,1fr)_5.5rem_5.5rem_6.5rem_4.5rem_3rem_6rem_7.5rem]";

export function PropertyLink({ listing }: { listing: Listing }) {
  return listing.url ? (
    <a href={listing.url} target="_blank" rel="noreferrer" className="font-semibold text-brand underline decoration-line underline-offset-3 hover:decoration-brand">
      {listing.property}
    </a>
  ) : (
    <span className="font-semibold">{listing.property}</span>
  );
}

const Pill = ({ tone, children }: { tone: string; children: ReactNode }) => (
  <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${tone}`}>{children}</span>
);

/** Stacked label and value on small screens, a plain cell under the column header on large ones. */
const Stat = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="lg:text-right">
    <div className="text-xs text-soft lg:sr-only">{label}</div>
    <div className="text-sm">{children}</div>
  </div>
);

const Detail = ({ label, children }: { label: string; children: ReactNode }) =>
  children ? (
    <div>
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-sm text-soft">{children}</dd>
    </div>
  ) : null;

export function ListingRow({ listing: l, position, assumptions: a, saving, onDisqualify }: {
  listing: Listing; position: number; assumptions: Assumptions; saving: boolean; onDisqualify: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const piti = l.listPrice === null ? null : monthlyPiti(l.listPrice, l, a);
  const delta = piti === null ? null : Math.round(piti) - a.cap;
  const highTax = l.effTax !== null && l.effTax > HIGH_TAX + 1e-9;

  return (
    <li className="border-b border-line last:border-0">
      <div
        className={`grid grid-cols-3 items-center gap-x-3 gap-y-3 px-4 py-4 hover:bg-page/60 ${COLUMNS}`}
        onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button,input,textarea,label,form")) setOpen(!open); }}
      >
        <div className="col-span-3 flex gap-3 lg:contents">
          <button
            aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} details for ${l.property}`} onClick={() => setOpen(!open)}
            className="h-9 w-9 shrink-0 rounded bg-page font-bold hover:bg-line"
          >
            {position}
          </button>
          <div className="min-w-0">
            <PropertyLink listing={l} />
            <div className="mt-1 flex flex-wrap gap-1.5">
              {l.fitRating && <Pill tone="bg-brand text-white">{l.fitRating}</Pill>}
              {l.tier && <Pill tone={isTier(l, 1) ? "bg-ink text-white" : "bg-line text-ink"}>{l.tier}</Pill>}
              {l.status && !/^active$/i.test(l.status) && <Pill tone="bg-warn-bg text-warn">{l.status}</Pill>}
            </div>
          </div>
        </div>
        <Stat label="List price">{usd(l.listPrice)}</Stat>
        <Stat label="PITI / mo">
          <span className="font-semibold">{usd(piti)}</span>
          {l.annualTax === null && <span className="block text-xs text-warn">Tax missing</span>}
        </Stat>
        <Stat label="Vs. cap">
          {delta === null ? "–" : (
            <Pill tone={delta <= 0 ? "bg-good-bg text-good" : "bg-bad-bg text-bad"}>{delta > 0 ? "+" : ""}{usd(delta)}</Pill>
          )}
        </Stat>
        <Stat label="Eff. tax">
          {highTax ? <Pill tone="bg-warn-bg text-warn">{pct(l.effTax)}</Pill> : pct(l.effTax)}
        </Stat>
        <Stat label="DOM">{l.dom ?? "–"}</Stat>
        <Stat label="Target offer">{l.targetOffer || "–"}</Stat>
        <div className="col-span-3 lg:col-span-1 lg:justify-self-end">
          <DisqualifyButton property={l.property} disabled={saving} onConfirm={onDisqualify} />
        </div>
      </div>

      {open && (
        <div className="grid gap-6 bg-page/60 px-4 py-5 lg:grid-cols-[1fr_20rem] lg:pl-17">
          <dl className="grid content-start gap-4 sm:grid-cols-2">
            <Detail label="Pros">{l.pros}</Detail>
            <Detail label="Risks">{l.risks}</Detail>
            <Detail label="Next move">{l.nextMove}</Detail>
            <Detail label="Trigger">{l.trigger}</Detail>
            {l.sqftNote && (
              <div className="rounded border border-warn/30 bg-warn-bg p-3 text-sm text-warn sm:col-span-2">
                <dt className="font-semibold">Square footage flag</dt>
                <dd>{l.sqftNote}</dd>
              </div>
            )}
            <Detail label="Notes">{l.keyNotes}</Detail>
            <Detail label="Facts">
              {[l.bdBa && `${l.bdBa} bd/ba`, l.sqft && `${l.sqft} finished sq ft`, l.annualTax !== null && `${usd(l.annualTax)} annual tax`,
                `${usd(l.hoa)}/mo HOA`, l.mls && `MLS ${l.mls}`].filter(Boolean).join("\n")}
            </Detail>
          </dl>
          <table className="h-fit w-full rounded border border-line bg-panel text-sm">
            <tbody>
              {[["Fair value", l.fairValue], ["Offer", l.targetOffer], ["No-brainer", l.noBrainer], ["Walk above", l.walkAbove],
                [`Max price at ${usd(a.cap)}/mo`, usd(maxPrice(l, a))]].map(([k, v]) => (
                <tr key={k} className="border-b border-line last:border-0">
                  <th scope="row" className="px-3 py-2 text-left font-normal text-soft">{k}</th>
                  <td className="px-3 py-2 text-right font-semibold">{v || "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

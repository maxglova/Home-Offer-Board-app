"use client";
import { useState } from "react";
import type { Assumptions } from "@/lib/types";

const FIELDS: { key: keyof Assumptions; label: string; max: number; step: number; unit: "%" | "$" }[] = [
  { key: "rate", label: "30-yr rate", max: 12, step: 0.05, unit: "%" },
  { key: "downPct", label: "Down payment", max: 60, step: 1, unit: "%" },
  { key: "pmiPct", label: "PMI", max: 2, step: 0.05, unit: "%" },
  { key: "insPct", label: "Insurance", max: 2, step: 0.05, unit: "%" },
  { key: "cap", label: "Monthly cap", max: 8000, step: 50, unit: "$" },
];

function Field({ field, value, onChange }: { field: (typeof FIELDS)[number]; value: number; onChange: (n: number) => void }) {
  const { label, max, step, unit } = field;
  const shown = unit === "%" ? Number((value * 100).toFixed(4)) : value;
  // Holds half-typed text such as "7." or an empty box without disturbing the numbers.
  const [draft, setDraft] = useState<string | null>(null);
  const hardMax = unit === "%" ? 100 : 1_000_000;
  const set = (s: string) => {
    const n = Number(s);
    if (s.trim() !== "" && n >= 0 && n <= hardMax) onChange(unit === "%" ? n / 100 : n);
  };
  return (
    <div className="min-w-0">
      <label className="flex items-center justify-between gap-2 text-sm text-soft">
        {label}
        <span className="flex items-center gap-1 text-ink">
          {unit === "$" && "$"}
          <input
            inputMode="decimal" aria-label={label}
            className="w-18 rounded border border-line bg-panel px-2 py-1 text-right font-semibold"
            value={draft ?? String(shown)}
            onChange={(e) => { setDraft(e.target.value); set(e.target.value); }}
            onBlur={() => setDraft(null)}
          />
          {unit === "%" && "%"}
        </span>
      </label>
      <input
        type="range" aria-label={`${label} slider`} className="mt-2 block w-full"
        min={0} max={max} step={step} value={Math.min(shown, max)}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  );
}

export function BudgetBar({ base, value, onChange }: { base: Assumptions; value: Assumptions; onChange: (a: Assumptions) => void }) {
  const changed = FIELDS.some((f) => Math.abs(base[f.key] - value[f.key]) > 1e-9);
  return (
    <section aria-label="What-if budget" className="rounded-lg border border-line bg-panel p-4">
      <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">What-if budget</h2>
        {changed ? (
          <button className="rounded border border-line px-3 py-1 text-sm font-medium hover:bg-page" onClick={() => onChange(base)}>
            Reset to Sheet values
          </button>
        ) : (
          <span className="text-sm text-soft">Using Sheet values</span>
        )}
      </div>
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-5">
        {FIELDS.map((f) => (
          <Field key={f.key} field={f} value={value[f.key]} onChange={(n) => onChange({ ...value, [f.key]: n })} />
        ))}
      </div>
    </section>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";

const REASONS = ["Over Budget", "No En-Suite / Layout", "Flip / Condition Risk", "High Tax / HOA", "Location / Schools", "Custom note"];

export function DisqualifyButton({ property, disabled, onConfirm }: { property: string; disabled: boolean; onConfirm: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  const [note, setNote] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const custom = pick === "Custom note";
  const reason = custom ? note.trim() : pick;

  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLInputElement>("input[type=radio]")?.focus();
    root.current?.querySelector("form")?.scrollIntoView({ block: "nearest" });
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  return (
    <div
      ref={root} className="relative"
      onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); trigger.current?.focus(); } }}
    >
      <button
        ref={trigger} disabled={disabled} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(!open)}
        className="rounded border border-line bg-panel px-3 py-1.5 text-sm font-medium hover:border-bad hover:text-bad"
      >
        {disabled ? "Saving…" : "Disqualify"}
      </button>
      {open && (
        <form
          role="dialog" aria-label={`Disqualify ${property}`}
          className="absolute right-0 z-20 mt-2 w-68 rounded-lg border border-line bg-panel p-4 text-left shadow-xl"
          onSubmit={(e) => { e.preventDefault(); if (reason) { setOpen(false); onConfirm(reason); } }}
        >
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Why rule it out?</legend>
            {REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2 rounded px-1 py-1.5 text-sm hover:bg-page">
                <input type="radio" name="reason" checked={pick === r} onChange={() => setPick(r)} className="accent-brand" />
                {r}
              </label>
            ))}
          </fieldset>
          {custom && (
            <textarea
              autoFocus aria-label="Custom reason" maxLength={500} rows={3} value={note} onChange={(e) => setNote(e.target.value)}
              className="mt-2 w-full rounded border border-line p-2 text-sm"
            />
          )}
          <button disabled={!reason} className="mt-3 w-full rounded bg-bad px-3 py-2 text-sm font-semibold text-white">
            Confirm disqualify
          </button>
        </form>
      )}
    </div>
  );
}

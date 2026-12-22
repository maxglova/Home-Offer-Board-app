"use client";
import { useState } from "react";
import { relayable } from "@/lib/media";

/** Tries the photo's own site, then our server, then shows an outline house that says what went wrong. */
export function HomePhoto({ src, alt, className }: { src: string | null; alt: string; className: string }) {
  const [failed, setFailed] = useState<string[]>([]);
  const sources = src ? [src, ...(relayable(src) ? [`/api/photo?url=${encodeURIComponent(src)}`] : [])] : [];
  const current = sources.find((s) => !failed.includes(s));
  if (current)
    // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary by listing
    return <img key={current} src={current} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed((f) => [...f, current])} className={`rounded bg-line object-cover ${className}`} />;
  return (
    <div className={`grid place-content-center justify-items-center rounded bg-line/60 text-xs text-soft ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="h-7 w-7 opacity-60" aria-hidden>
        <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" />
      </svg>
      {src ? "Photo blocked" : "No photo link"}
    </div>
  );
}

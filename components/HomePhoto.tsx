"use client";
import { useState } from "react";

/** Falls back to an outline house when there is no photo or the listing site refuses to serve it. */
export function HomePhoto({ src, alt, className }: { src: string | null; alt: string; className: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (src && src !== failed)
    // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary by listing
    return <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)} className={`rounded bg-line object-cover ${className}`} />;
  return (
    <div role="img" aria-label="No photo available" className={`grid place-items-center rounded bg-line/60 text-soft ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className="h-7 w-7 opacity-60" aria-hidden>
        <path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" />
      </svg>
    </div>
  );
}

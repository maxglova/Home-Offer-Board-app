const TYPES: [RegExp, string][] = [
  [/\btown\s?(home|house)s?\b/i, "Townhome"],
  [/\bcondo(minium)?s?\b/i, "Condo"],
  [/\bduplex\b/i, "Duplex"],
  [/\bpaired home\b/i, "Paired home"],
  [/\branch\b/i, "Ranch"],
  [/\bsplit[- ]level\b/i, "Split-level"],
  [/\btri[- ]level\b/i, "Tri-level"],
  [/\bbi[- ]level\b/i, "Bi-level"],
  [/\b(two|2)[- ]stor(y|ies)\b/i, "Two-story"],
];

/** Home type named in the Sheet's own notes, or "" when they do not say. */
export function typeFromNotes(...notes: string[]): string {
  for (const note of notes) for (const [pattern, name] of TYPES) if (pattern.test(note)) return name;
  return "";
}

export function webUrl(s: string): string | null {
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

/** Photo hosts the server may fetch from. An open list would let the app be used to reach other systems. */
export function relayable(url: string): boolean {
  const safe = webUrl(url);
  if (!safe) return false;
  const { protocol, hostname, port } = new URL(safe);
  return protocol === "https:" && !port && /(^|\.)(rdcpix\.com|zillowstatic\.com|cdn-redfin\.com)$/.test(hostname);
}

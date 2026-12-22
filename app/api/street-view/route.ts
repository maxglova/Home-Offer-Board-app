import { sheetConnected } from "@/lib/sheet";

/** Relays a Street View image so the API key never reaches the browser. */
export async function GET(req: Request) {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  const address = new URL(req.url).searchParams.get("address")?.trim();
  // sheetConnected also means the password gate is on, so strangers cannot spend the quota.
  if (!key || !sheetConnected() || !address || address.length > 200) return new Response(null, { status: 404 });
  const query = new URLSearchParams({
    location: /\bCO\b/.test(address) ? address : `${address}, CO, USA`,
    size: "640x480", source: "outdoor", return_error_code: "true", key,
  });
  const res = await fetch(`https://maps.googleapis.com/maps/api/streetview?${query}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) {
    // 404 means no imagery. Anything else is a key, billing or quota problem worth logging.
    if (res?.status !== 404) console.error("Street View request failed:", res?.status ?? "no response");
    return new Response(null, { status: 404 });
  }
  return new Response(res.body, {
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": res.headers.get("cache-control")?.replace("public", "private") ?? "private, no-store",
    },
  });
}

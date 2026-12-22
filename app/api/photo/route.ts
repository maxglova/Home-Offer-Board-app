import { relayable } from "@/lib/media";

/** Relays a listing photo for browsers whose blockers refuse the image site. Known photo hosts only. */
export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url") ?? "";
  if (!relayable(url)) return new Response(null, { status: 404 });
  const res = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !/^image\/(jpeg|png|webp|avif|gif)\b/.test(type)) {
    console.error("Photo request failed:", new URL(url).host, res?.status ?? "no response", type);
    return new Response(null, { status: 404 });
  }
  return new Response(res.body, {
    headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
}

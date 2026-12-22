import { callSheet, sheetConnected } from "@/lib/sheet";

export const maxDuration = 60;

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  // Requiring JSON stops another site from submitting a form with the saved password.
  if (!req.headers.get("content-type")?.startsWith("application/json")) return bad("Expected JSON.", 415);
  const body = await req.json().catch(() => null);
  const { action, key, reason } = body ?? {};
  if (action !== "disqualify" && action !== "restore") return bad("Unknown action.");
  if (typeof key !== "string" || !key.trim()) return bad("Missing listing.");
  if (action === "disqualify" && (typeof reason !== "string" || !reason.trim() || reason.length > 500))
    return bad("A reason of up to 500 characters is required.");
  if (!sheetConnected()) return Response.json({ date: new Date().toISOString().slice(0, 10) });
  try {
    return Response.json(await callSheet({ action, key, reason: action === "disqualify" ? reason.trim() : "" }));
  } catch (e) {
    return bad((e as Error).message, 502);
  }
}

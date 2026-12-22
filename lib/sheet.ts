import "server-only";
import { parseBoard } from "./parse";
import { sampleRaw } from "./sample";
import type { Board, RawBoard } from "./types";

export const sheetConnected = () => Boolean(process.env.APPS_SCRIPT_URL);

/** Every call is a POST so the token travels in the body and never lands in a URL or log. */
export async function callSheet<T>(payload: Record<string, unknown>): Promise<T> {
  const token = process.env.APPS_SCRIPT_TOKEN;
  if (!token) throw new Error("APPS_SCRIPT_TOKEN is not set on the server.");
  const res = await fetch(process.env.APPS_SCRIPT_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, token }),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.text();
  let json: { ok: boolean; error?: string; data?: T };
  try {
    json = JSON.parse(body);
  } catch {
    // Apps Script serves an HTML page when it crashes or is not deployed for "Anyone".
    throw new Error("The Sheet endpoint returned a web page instead of data. Check the Apps Script deployment and its access setting.");
  }
  if (!json.ok) throw new Error(json.error || "The Sheet endpoint reported an error.");
  return json.data as T;
}

export async function loadBoard(): Promise<Board> {
  if (!sheetConnected()) return parseBoard(sampleRaw, "sample");
  const board = parseBoard(await callSheet<RawBoard>({ action: "read" }));
  return { ...board, streetView: Boolean(process.env.GOOGLE_MAPS_API_KEY) };
}

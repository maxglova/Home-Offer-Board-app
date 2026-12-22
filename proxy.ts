import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Password gate for the page and the API. Any username works. */
export function proxy(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) {
    // Never expose a connected Sheet on a public URL without a password.
    if (process.env.NODE_ENV === "production" && process.env.APPS_SCRIPT_URL)
      return new NextResponse("Set APP_PASSWORD on the server to use this app.", { status: 503 });
    return NextResponse.next();
  }
  const [scheme, value] = (req.headers.get("authorization") ?? "").split(" ");
  if (scheme === "Basic" && value) {
    const given = Buffer.from(value, "base64").toString("utf8");
    if (timingSafeEqual(digest(given.slice(given.indexOf(":") + 1)), digest(password))) return NextResponse.next();
  }
  return new NextResponse("Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Offer Board", charset="UTF-8"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };

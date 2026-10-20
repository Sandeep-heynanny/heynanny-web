import { NextResponse, type NextRequest } from "next/server";

/** Canonical host. Every other host we serve (www) gets a 301 to this one. */
const CANONICAL_HOST = "heynanny.in";
const REDIRECT_HOSTS = new Set(["www.heynanny.in"]);

export function proxy(request: NextRequest) {
  // Behind Firebase App Hosting the public host arrives in x-forwarded-host.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");

  if (!REDIRECT_HOSTS.has(host)) return NextResponse.next();

  const url = new URL(request.nextUrl.pathname + request.nextUrl.search, `https://${CANONICAL_HOST}`);
  return NextResponse.redirect(url, 301);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};

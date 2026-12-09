import { timingSafeEqual } from "node:crypto";
import { next, rewrite } from "@vercel/functions";

const noStore = { "Cache-Control": "private, no-store" };
const rawOrigin = process.env.TRACERADAR_API_ORIGIN;
const originSecret = process.env.TRACERADAR_ORIGIN_SECRET;
const password = process.env.TRACERADAR_PASSWORD;

function backendUrl() {
  try {
    const url = new URL(rawOrigin);
    return url.protocol === "https:" && url.href === url.origin + "/" ? url : null;
  } catch {
    return null;
  }
}

function authorized(request) {
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Basic " + Buffer.from("traceradar:" + password).toString("base64"));
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export default function middleware(request) {
  const backend = backendUrl();
  if (!backend || !password || password.length < 24 || !originSecret || originSecret.length < 32) {
    return new Response("TraceRadar hosting is not configured.", { status: 503, headers: noStore });
  }
  if (!authorized(request)) {
    return new Response("Sign in to TraceRadar.", {
      status: 401,
      headers: { ...noStore, "WWW-Authenticate": 'Basic realm="TraceRadar", charset="UTF-8"' },
    });
  }

  const url = new URL(request.url);
  if (url.pathname !== "/api" && !url.pathname.startsWith("/api/")) return next();

  if (!["GET", "HEAD"].includes(request.method) && request.headers.get("origin") !== url.origin) {
    return new Response("Forbidden", { status: 403, headers: noStore });
  }

  const headers = new Headers();
  for (const name of ["accept", "content-type", "idempotency-key"]) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  headers.set("x-traceradar-origin", originSecret);
  return rewrite(new URL(url.pathname + url.search, backend), {
    request: { headers },
    headers: noStore,
  });
}

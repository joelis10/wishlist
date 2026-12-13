import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getVintedConnectionByKey,
  parseVintedPayload,
  publicOrigin,
  saveVintedSnapshot,
} from "@/lib/vinted";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 3_000_000;
const VINTED_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*vinted\.[a-z]{2,}(\.[a-z]{2,})?$/i;

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "cache-control": "no-store, max-age=0",
    vary: "Origin",
  };
  if (origin && VINTED_ORIGIN.test(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["access-control-allow-methods"] = "POST, OPTIONS";
    headers["access-control-allow-headers"] = "content-type";
    headers["access-control-max-age"] = "600";
  }
  return headers;
}

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request.headers.get("origin")),
  });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const headers = corsHeaders(origin);

  if (!origin || !VINTED_ORIGIN.test(origin)) {
    return NextResponse.json(
      { error: "This endpoint only accepts Vinted pages." },
      { status: 403, headers },
    );
  }

  const key = request.nextUrl.searchParams.get("k") ?? "";
  const connection = getVintedConnectionByKey(key);
  if (!connection) {
    return NextResponse.json(
      { error: "This Wishlist bookmark is no longer valid. Set up Vinted again in Settings." },
      { status: 401, headers },
    );
  }

  if (!checkRateLimit(`vinted-bridge:${connection.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many Vinted syncs. Try again in a little while." },
      { status: 429, headers },
    );
  }

  const raw = await request.text();
  if (!raw || raw.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "That favourites list is too large." },
      { status: 413, headers },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400, headers });
  }

  const parsed = parseVintedPayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers });
  }

  const snapshot = saveVintedSnapshot(connection.id, parsed.payload);
  const base = await publicOrigin();

  return NextResponse.json(
    {
      ok: true,
      count: snapshot.items.length,
      returnUrl: `${base}/settings?vinted=connected#vinted`,
    },
    { status: 200, headers },
  );
}

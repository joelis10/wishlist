import { NextRequest, NextResponse } from "next/server";
import { buildBridgeScript, buildInvalidKeyScript } from "@/lib/vinted-bridge-script";
import { getVintedConnectionByKey, publicOrigin } from "@/lib/vinted";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = {
  "content-type": "application/javascript; charset=utf-8",
  "cache-control": "no-store, max-age=0",
  "access-control-allow-origin": "*",
};

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("k") ?? "";
  const connection = getVintedConnectionByKey(key);
  if (!connection) {
    return new NextResponse(buildInvalidKeyScript(), { status: 401, headers: NO_STORE });
  }

  const origin = await publicOrigin();
  return new NextResponse(buildBridgeScript(connection.bridgeKey, origin), {
    status: 200,
    headers: NO_STORE,
  });
}

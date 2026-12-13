import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { buildBridgeScript } from "@/lib/vinted-bridge-script";
import { getVintedConnection, publicOrigin } from "@/lib/vinted";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const connection = getVintedConnection(viewer.id);
  if (!connection) return NextResponse.json({ error: "Connect Vinted first." }, { status: 404 });

  const origin = await publicOrigin();
  const script = buildBridgeScript(connection.bridgeKey, origin);

  return new NextResponse(script, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store, max-age=0",
    },
  });
}

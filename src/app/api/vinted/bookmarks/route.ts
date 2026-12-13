import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { buildBookmarklet, getVintedConnection, publicOrigin } from "@/lib/vinted";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const connection = getVintedConnection(viewer.id);
  if (!connection) return NextResponse.json({ error: "Connect Vinted first." }, { status: 404 });

  const origin = await publicOrigin();
  const bookmarklet = buildBookmarklet(connection.bridgeKey, origin);

  const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><A HREF="${escapeHtml(bookmarklet)}">Wishlist</A>
</DL><p>
`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-disposition": 'attachment; filename="wishlist-bookmarks.html"',
      "cache-control": "no-store, max-age=0",
    },
  });
}

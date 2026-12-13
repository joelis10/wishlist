import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { importVintedItemsAction } from "@/app/actions/vinted";
import { ChevronLeftIcon } from "@/components/icons";
import { VintedPicker, type PickerItem } from "@/components/vinted-picker";
import { WishlistAccent } from "@/components/wishlist-accent";
import { requireViewer } from "@/lib/auth";
import { accentStyle } from "@/lib/accent";
import { getVintedConnection, isVintedSnapshotStale, listImportedSourceIds } from "@/lib/vinted";import { getWishlistAccess, getWishlistBySlug } from "@/lib/wishlists";

export const dynamic = "force-dynamic";

export const metadata = { title: "Add from Vinted" };

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ empty?: string }>;
};

function pulledLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "a while ago";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export default async function VintedPickerPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const { empty } = await searchParams;

  const wishlist = getWishlistBySlug(slug);
  if (!wishlist) notFound();

  const viewer = await requireViewer(`/w/${slug}/vinted`);
  const access = getWishlistAccess(wishlist.id, viewer.id);
  if (!access?.canEditItems) notFound();

  const connection = getVintedConnection(viewer.id);
  const snapshot = connection?.snapshot;
  if (!snapshot || snapshot.items.length === 0) redirect("/settings#vinted");

  const alreadyImported = listImportedSourceIds(wishlist.id);
  const items: PickerItem[] = snapshot.items.map((item) => ({
    ...item,
    added: alreadyImported.has(String(item.id)),
  }));

  const stale = isVintedSnapshotStale(snapshot.fetchedAt);

  return (
    <div
      className="container-page max-w-2xl pb-12 pt-6 sm:pt-8"
      style={accentStyle(wishlist.accentColor)}
    >
      <WishlistAccent color={wishlist.accentColor} />
      <Link href={`/w/${wishlist.slug}`} className="btn btn-ghost btn-sm -ml-2">
        <ChevronLeftIcon className="size-4" />
        {wishlist.title}
      </Link>
      <h1 className="mt-2 text-3xl">Pull from Vinted</h1>

      {stale ? (
        <p className="mt-4 rounded-xl border border-line bg-raised/70 px-3.5 py-3 text-sm leading-relaxed text-muted">
          These favourites were pulled on {pulledLabel(snapshot.fetchedAt)}, so they may be out of
          date.{" "}
          <Link
            href="/settings?vinted=refresh#vinted-update"
            className="text-ink underline decoration-line underline-offset-4 hover:decoration-accent"
          >
            Refresh them with your bookmark
          </Link>
          .
        </p>
      ) : null}

      <div className="mt-6">
        <VintedPicker
          wishlistId={wishlist.id}
          wishlistTitle={wishlist.title}
          items={items}
          emptySelection={empty === "1"}
          action={importVintedItemsAction}
        />
      </div>
    </div>
  );
}

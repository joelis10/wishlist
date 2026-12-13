import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { accentStyle } from "@/lib/accent";
import { getItem, listItems } from "@/lib/items";
import { getWishlistAccess, getWishlistBySlug, listEditableWishlists } from "@/lib/wishlists";
import { updateItemAction } from "@/app/actions/items";
import { ChevronLeftIcon } from "@/components/icons";
import { CopyItemSection } from "@/components/copy-item-section";
import { DeleteItemForm } from "@/components/delete-item-form";
import { ItemForm } from "@/components/item-form";
import { WishlistAccent } from "@/components/wishlist-accent";

export const dynamic = "force-dynamic";

export const metadata = { title: "Edit item" };

type PageProps = {
  params: Promise<{ slug: string; itemId: string }>;
};

export default async function EditItemPage({ params }: PageProps) {
  const { slug, itemId: rawItemId } = await params;
  const wishlist = getWishlistBySlug(slug);
  const itemId = Number(rawItemId);
  if (!wishlist || !Number.isInteger(itemId)) notFound();

  const viewer = await requireViewer(`/w/${slug}/items/${itemId}/edit`);
  const access = getWishlistAccess(wishlist.id, viewer.id);
  if (!access?.canEditItems) notFound();

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlist.id || item.deletedAt) notFound();

  // Keep claims hidden from the owner. Editors can still see and clear them.
  const claimedByName =
    !access.isOwner && item.claimedAt ? item.claimedByName : null;
  const copyTargets = listEditableWishlists(viewer.id)
    .filter((candidate) => candidate.id !== wishlist.id)
    .map((candidate) => ({
      id: candidate.id,
      slug: candidate.slug,
      title: candidate.title,
      itemTitles: listItems(candidate.id).map((targetItem) => targetItem.title),
    }));

  return (
    <div
      className="container-page max-w-2xl pb-20 pt-8 sm:pt-10"
      style={accentStyle(access.wishlist.accentColor)}
    >
      <WishlistAccent color={access.wishlist.accentColor} />
      <Link href={`/w/${slug}`} className="btn btn-ghost btn-sm -ml-2">
        <ChevronLeftIcon className="size-4" />
        {access.wishlist.title}
      </Link>
      <h1 className="mb-6 mt-2 text-3xl">Edit item</h1>

      <ItemForm
        action={updateItemAction}
        wishlistId={wishlist.id}
        itemId={item.id}
        mode="edit"
        cancelHref={`/w/${slug}`}
        claimedByName={claimedByName}
        defaults={{
          title: item.title,
          url: item.url || "",
          description: item.description || "",
          note: item.note || "",
          price: item.priceCents != null ? (item.priceCents / 100).toFixed(2) : "",
          currency: item.currency,
          imageUrl: item.imageUrl || "",
        }}
      />

      {copyTargets.length > 0 ? (
        <section className="mt-10 border-t border-line pt-6">
          <h2 className="mb-2 text-xl">Copy item</h2>
          <p className="mb-4 text-sm text-muted">
            Copy this item to another wishlist you own or can edit. Claim status is not copied.
          </p>
          <CopyItemSection
            itemId={item.id}
            itemTitle={item.title}
            sourceWishlistId={wishlist.id}
            targets={copyTargets}
          />
        </section>
      ) : null}

      {access.isOwner ? (
        <div className="mt-10 border-t border-line pt-6">
          <DeleteItemForm
            wishlistId={wishlist.id}
            itemId={item.id}
            itemTitle={item.title}
          />
        </div>
      ) : null}
    </div>
  );
}

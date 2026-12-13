import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { claimsCookieName, claimsModeFromCookie } from "@/lib/claims";
import { absoluteUrl } from "@/lib/env";
import { listDeletedItems } from "@/lib/items";
import { getWishlistAccess, getWishlistBySlug, listShares } from "@/lib/wishlists";
import { deleteWishlistAction } from "@/app/actions/wishlists";
import { ChevronLeftIcon, TrashIcon } from "@/components/icons";
import { ClaimsViewToggle } from "@/components/claims-view-toggle";
import { DeletedItemsSection } from "@/components/deleted-items-section";
import { ConfirmForm } from "@/components/confirm-form";
import { CopyLink } from "@/components/copy-link";
import { ShareManager } from "@/components/share-manager";
import { WishlistSettingsForm } from "@/components/wishlist-settings-form";
import { WishlistAccent } from "@/components/wishlist-accent";
import { accentStyle } from "@/lib/accent";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wishlist settings" };

type PageProps = { params: Promise<{ slug: string }> };

export default async function WishlistSettingsPage({ params }: PageProps) {
  const { slug } = await params;
  const wishlist = getWishlistBySlug(slug);
  if (!wishlist) notFound();

  const viewer = await requireViewer(`/w/${slug}/settings`);
  const access = getWishlistAccess(wishlist.id, viewer.id);
  if (!access?.canManage) notFound();

  const shares = listShares(wishlist.id);
  const deletedItems = listDeletedItems(wishlist.id).map((item) => ({
    id: item.id,
    title: item.title,
    deletedLabel: item.deletedAt
      ? new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(item.deletedAt))
      : "",
  }));
  const cookieStore = await cookies();
  const claimsMode = claimsModeFromCookie(
    cookieStore.get(claimsCookieName(wishlist.id))?.value,
    access.isOwner,
  );

  return (
    <div
      className="container-page max-w-2xl pb-24 pt-10 sm:pt-14"
      style={accentStyle(wishlist.accentColor)}
    >
      <WishlistAccent color={wishlist.accentColor} />
      <Link href={`/w/${wishlist.slug}`} className="btn btn-ghost btn-sm -ml-2">
        <ChevronLeftIcon className="size-4" />
        {wishlist.title}
      </Link>
      <h1 className="mt-2 text-3xl">Wishlist settings</h1>

      <section className="mt-9">
        <h2 className="mb-5 text-xl">Details</h2>
        <WishlistSettingsForm wishlist={wishlist} />
      </section>

      <section className="mt-9 border-t border-line pt-9">
        <h2 className="mb-2 text-xl">Share</h2>
        <p className="mb-4 text-sm leading-relaxed text-muted">
          Anyone with this link can view it. Add someone below for a private share.
        </p>
        <CopyLink url={absoluteUrl(`/w/${wishlist.slug}`)} title={wishlist.title} />
      </section>

      <section className="mt-9 border-t border-line pt-9">
        <h2 className="mb-2 text-xl">People</h2>
        <p className="mb-4 text-sm leading-relaxed text-muted">
          Choose whether someone can view or edit items. Only you can change these settings.
        </p>
        <ShareManager wishlistId={wishlist.id} shares={shares} />
      </section>

      <section className="mt-9 border-t border-line pt-9">
        <h2 className="mb-2 text-xl">Claims</h2>
        <p className="mb-4 text-sm leading-relaxed text-muted">
          Owner view hides claimed items to keep surprises intact. Guest view shows claims the way a
          buyer sees them.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-raised/60 px-3.5 py-3">
          <div>
            <p className="text-sm font-medium text-ink">View this wishlist as</p>
            <p className="mt-0.5 text-xs text-muted">Stored in this browser.</p>
          </div>
          <ClaimsViewToggle
            wishlistId={wishlist.id}
            wishlistSlug={wishlist.slug}
            asGuest={claimsMode === "guest"}
          />
        </div>
      </section>

      <section className="mt-9 border-t border-line pt-9">
        <h2 className="mb-2 text-xl">Deleted items</h2>
        <p className="mb-4 text-sm leading-relaxed text-muted">
          Deleted items are hidden from you. Other people with the link can still see them for 14
          days, marked as deleted.
        </p>
        <DeletedItemsSection wishlistId={wishlist.id} items={deletedItems} />
      </section>

      <section className="mt-9 border-t border-line pt-9">
        <h2 className="mb-2 text-xl">Delete wishlist</h2>
        <p className="mb-4 text-sm text-muted">This removes the wishlist and every item in it.</p>
        <ConfirmForm
          action={deleteWishlistAction}
          hidden={{ wishlistId: wishlist.id }}
          title="Delete this wishlist?"
          description={`“${wishlist.title}” and all of its items will be permanently deleted.`}
          triggerLabel={
            <>
              <TrashIcon className="size-4" />
              Delete wishlist
            </>
          }
        />
      </section>
    </div>
  );
}

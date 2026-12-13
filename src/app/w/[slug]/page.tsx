import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { accentStyle } from "@/lib/accent";
import { claimsCookieName, claimsModeFromCookie } from "@/lib/claims";
import { getExchangeRates, getPreferredCurrency } from "@/lib/currency";
import { endDateLabel } from "@/lib/dates";
import { absoluteUrl } from "@/lib/env";
import { deletedItemCutoff, listDeletedItems, listItems } from "@/lib/items";
import { getWishlistAccess, getWishlistBySlug } from "@/lib/wishlists";
import { CalendarIcon, PlusIcon, SettingsIcon, UserIcon } from "@/components/icons";
import { RememberWishlist } from "@/components/remember-wishlist";
import { ShareWishlistButton } from "@/components/share-wishlist-button";
import { ClaimsToggle } from "@/components/claims-toggle";
import { SpoilerGate } from "@/components/spoiler-gate";
import { WishlistItems } from "@/components/wishlist-items";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{
    imported?: string;
    skipped?: string;
    capped?: string;
  }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const wishlist = getWishlistBySlug(slug);
  if (!wishlist) return { title: "Wishlist" };

  const description = `${wishlist.itemCount} ${
    wishlist.itemCount === 1 ? "item" : "items"
  } · by ${wishlist.ownerUsername}${wishlist.description ? ` — ${wishlist.description}` : ""}`.slice(
    0,
    300,
  );
  const image = wishlist.imagePath ? absoluteUrl(wishlist.imagePath) : absoluteUrl("/og-default.png");
  const imageSize = wishlist.imagePath ? { width: 1600, height: 1000 } : { width: 1200, height: 630 };
  const url = absoluteUrl(`/w/${wishlist.slug}`);

  return {
    title: wishlist.title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      title: wishlist.title,
      description,
      url,
      siteName: "Wishlist",
      images: [{ url: image, ...imageSize, alt: wishlist.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: wishlist.title,
      description,
      images: [image],
    },
  };
}

export default async function WishlistPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const notice = await searchParams;
  const wishlist = getWishlistBySlug(slug);
  if (!wishlist) notFound();

  const viewer = await getViewer();
  const access = getWishlistAccess(wishlist.id, viewer?.id ?? null);
  if (!access) notFound();
  const items = listItems(wishlist.id);
  if (!access.isOwner) {
    const cutoff = deletedItemCutoff();
    items.push(
      ...listDeletedItems(wishlist.id).filter(
        (item) => item.deletedAt !== null && item.deletedAt >= cutoff,
      ),
    );
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  }
  const preferredCurrency = await getPreferredCurrency(viewer);
  const rates = getExchangeRates();
  const cookieStore = await cookies();
  const claimsMode = claimsModeFromCookie(
    cookieStore.get(claimsCookieName(wishlist.id))?.value,
    access.isOwner,
  );
  const showClaims = claimsMode === "guest";
  const canClaim = showClaims && !access.isOwner;

  const visibleItems = showClaims
    ? items
    : items.map((item) => ({
        ...item,
        claimed: false,
        claimedAt: null,
        claimedByUserId: null,
        claimedByName: null,
      }));

  const end = endDateLabel(wishlist.endDate, wishlist.recurrence);
  const ended = end ? end.relative.includes("ago") : false;

  return (
    <div className="container-page pb-20 pt-6 sm:pt-8" style={accentStyle(wishlist.accentColor)}>
      {wishlist.imagePath ? (
        <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-line bg-raised sm:w-1/2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={wishlist.imagePath}
            alt=""
            className="h-full w-full object-cover"
            fetchPriority="high"
          />
        </div>
      ) : null}

      <div className={wishlist.imagePath ? "mt-5" : "mt-1"}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl leading-tight sm:text-4xl">{wishlist.title}</h1>
            {wishlist.description ? (
              <p className="prose-quiet mt-2 max-w-2xl text-[15px]">{wishlist.description}</p>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {access.canEditItems ? (
              <Link href={`/w/${wishlist.slug}/add`} className="btn btn-primary btn-sm">
                <PlusIcon className="size-4" />
                Add item
              </Link>
            ) : null}
            {access.isOwner ? (
              <ShareWishlistButton
                title={wishlist.title}
                url={absoluteUrl(`/w/${wishlist.slug}`)}
              />
            ) : null}
            {access.isOwner ? (
              <Link
                href={`/w/${wishlist.slug}/settings`}
                className="btn btn-secondary btn-sm"
                aria-label="Wishlist settings"
              >
                <SettingsIcon className="size-4" />
                <span className="hidden xs:inline">Settings</span>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <UserIcon className="size-3.5" />
            by {wishlist.ownerUsername}
          </span>
          {end ? (
            <span className="inline-flex items-center gap-1.5">
              <CalendarIcon className="size-3.5" />
              {ended ? "Ended" : "Ends"} {end.date} · {end.relative}
              {end.recurrence !== "none" ? ` · repeats ${end.recurrence}` : ""}
            </span>
          ) : null}
          {!access.isOwner && claimsMode !== "unknown" ? (
            <ClaimsToggle wishlistId={wishlist.id} wishlistSlug={wishlist.slug} showClaims={showClaims} />
          ) : null}
        </div>
      </div>

      {notice.imported || notice.skipped || notice.capped ? (
        <div className="mt-6 flex items-start justify-between gap-3 rounded-xl border border-line bg-raised/70 px-3.5 py-3 text-sm">
          <p className="leading-relaxed text-ink">
            {[
              notice.imported
                ? `Added ${notice.imported} item${notice.imported === "1" ? "" : "s"} from Vinted.`
                : null,
              notice.skipped ? `${notice.skipped} already here.` : null,
              notice.capped ? `${notice.capped} not added because the wishlist is full.` : null,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
          <Link
            href={`/w/${wishlist.slug}`}
            className="shrink-0 text-lg leading-none text-muted hover:text-ink"
            aria-label="Dismiss"
          >
            ×
          </Link>
        </div>
      ) : null}

      <div className="mt-8 border-t border-line pt-6">
        <WishlistItems
          wishlistId={wishlist.id}
          wishlistSlug={wishlist.slug}
          items={visibleItems}
          canEdit={access.canEditItems}
          canClaim={canClaim}
          showClaims={showClaims}
          viewerName={viewer?.username ?? null}
          preferredCurrency={preferredCurrency}
          rates={rates}
          showClaimedToggle={showClaims}
        />
      </div>

      {!access.isOwner && !access.sharePermission ? (
        <RememberWishlist slug={wishlist.slug} />
      ) : null}

      {claimsMode === "unknown" && !access.isOwner ? <SpoilerGate wishlistId={wishlist.id} wishlistSlug={wishlist.slug} /> : null}
    </div>
  );
}

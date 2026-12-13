import Link from "next/link";
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { accentStyle } from "@/lib/accent";
import { getWishlistAccess, getWishlistBySlug, listEditableWishlists } from "@/lib/wishlists";
import { getVintedConnection } from "@/lib/vinted";
import { AddItemFlow } from "@/components/add-item-flow";
import { ChevronLeftIcon } from "@/components/icons";
import { WishlistAccent } from "@/components/wishlist-accent";

export const dynamic = "force-dynamic";

export const metadata = { title: "Add item" };

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ url?: string | string[] }>;
};

export default async function AddItemPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const wishlist = getWishlistBySlug(slug);
  if (!wishlist) notFound();

  const query = await searchParams;
  const initialUrl = typeof query.url === "string" ? query.url.slice(0, 2000) : "";
  const nextPath = `/w/${slug}/add${initialUrl ? `?url=${encodeURIComponent(initialUrl)}` : ""}`;

  const viewer = await requireViewer(nextPath);
  const access = getWishlistAccess(wishlist.id, viewer.id);
  if (!access?.canEditItems) notFound();

  const wishlists = listEditableWishlists(viewer.id).map(({ id, slug: candidateSlug, title }) => ({
    id,
    slug: candidateSlug,
    title,
  }));

  const vintedReady = Boolean(getVintedConnection(viewer.id)?.snapshot?.items.length);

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
      <h1 className="mb-6 mt-2 text-3xl">Add item</h1>
      <AddItemFlow
        wishlistId={wishlist.id}
        wishlistSlug={slug}
        wishlists={wishlists}
        initialUrl={initialUrl}
        vintedReady={vintedReady}
      />
    </div>
  );
}

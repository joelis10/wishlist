export function claimsCookieName(wishlistId: number): string {
  return `wishlist_claims_${wishlistId}`;
}

export function claimsCookiePath(slug: string): string {
  return `/w/${slug}`;
}

export type ClaimsMode = "owner" | "guest" | "unknown";

export function claimsModeFromCookie(
  value: string | undefined,
  isOwner: boolean,
): ClaimsMode {
  // The owner must opt in explicitly to a guest view; a guest-mode cookie from
  // anonymous browsing must not reveal claims after they sign in.
  if (value === "owner-guest") return "guest";
  if (isOwner) return "owner";
  if (value === "guest") return "guest";
  if (value === "owner") return "owner";
  return "unknown";
}

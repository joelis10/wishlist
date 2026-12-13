"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import {
  disconnectVinted,
  getVintedConnection,
  importVintedItems,
  regenerateBridgeKey,
} from "@/lib/vinted";
import { getWishlistAccess } from "@/lib/wishlists";

export async function regenerateVintedKeyAction(): Promise<void> {
  const viewer = await requireViewer("/settings");
  regenerateBridgeKey(viewer.id);
  revalidatePath("/settings");
  redirect("/settings#vinted");
}

export async function disconnectVintedAction(): Promise<void> {
  const viewer = await requireViewer("/settings");
  disconnectVinted(viewer.id);
  revalidatePath("/settings");
  redirect("/settings#vinted");
}

export async function importVintedItemsAction(formData: FormData): Promise<void> {
  const wishlistId = Number(formData.get("wishlistId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canEditItems) redirect("/");

  const pickerPath = `/w/${access.wishlist.slug}/vinted`;
  const connection = getVintedConnection(viewer.id);
  const snapshot = connection?.snapshot;
  if (!snapshot) redirect("/settings#vinted");

  const selected = new Set(
    formData
      .getAll("ids")
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value > 0),
  );
  const chosen = snapshot.items.filter((item) => selected.has(item.id));
  if (chosen.length === 0) redirect(`${pickerPath}?empty=1`);

  const result = importVintedItems(wishlistId, chosen);

  revalidatePath(`/w/${access.wishlist.slug}`);
  revalidatePath("/");
  revalidatePath("/shared");

  const params = new URLSearchParams();
  if (result.added > 0) params.set("imported", String(result.added));
  if (result.skipped > 0) params.set("skipped", String(result.skipped));
  if (result.capped > 0) params.set("capped", String(result.capped));
  const query = params.toString();
  redirect(`/w/${access.wishlist.slug}${query ? `?${query}` : ""}`);
}

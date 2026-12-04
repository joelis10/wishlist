"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRequestIp, getViewer, requireViewer } from "@/lib/auth";
import {
  addItem,
  claimItem,
  copyItem,
  getItem,
  permanentlyDeleteItem,
  restoreItem,
  softDeleteItem,
  unclaimItem,
  updateItem,
} from "@/lib/items";
import type { ClaimResult, FormState } from "@/lib/forms";
import { checkRateLimit } from "@/lib/rate-limit";
import { getWishlistAccess } from "@/lib/wishlists";
import {
  cleanText,
  normalizeUrlInput,
  optionalUrl,
  parseCurrency,
  parsePriceToCents,
  siteDomain,
} from "@/lib/validation";

type ParsedItem =
  | {
      ok: true;
      input: {
        title: string;
        url: string | null;
        description: string | null;
        note: string | null;
        priceCents: number | null;
        currency: string;
        imageUrl: string | null;
        domain: string | null;
      };
    }
  | { ok: false; error: string };

function parseItemForm(formData: FormData): ParsedItem {
  const title = cleanText(formData.get("title"), 200);
  if (!title) return { ok: false, error: "Give the item a title." };

  const rawUrl = cleanText(formData.get("url"), 2000);
  let url: string | null = null;
  if (rawUrl) {
    try {
      url = normalizeUrlInput(rawUrl);
    } catch {
      return { ok: false, error: "That item link is not valid." };
    }
  }

  const rawImage = cleanText(formData.get("imageUrl"), 2000);
  let imageUrl: string | null = null;
  if (rawImage) {
    imageUrl = optionalUrl(rawImage);
    if (!imageUrl) return { ok: false, error: "That image link is not valid." };
  }

  const rawPrice = cleanText(formData.get("price"), 30);
  let priceCents: number | null = null;
  if (rawPrice) {
    priceCents = parsePriceToCents(rawPrice);
    if (priceCents == null) return { ok: false, error: "Enter a valid price." };
  }

  return {
    ok: true,
    input: {
      title,
      url,
      description: cleanText(formData.get("description"), 5000) || null,
      note: cleanText(formData.get("note"), 2000) || null,
      priceCents,
      currency: parseCurrency(formData.get("currency")),
      imageUrl,
      domain: siteDomain(url),
    },
  };
}

function revalidateWishlist(slug: string): void {
  revalidatePath(`/w/${slug}`);
  revalidatePath("/");
  revalidatePath("/shared");
}

export async function addItemAction(_state: FormState, formData: FormData): Promise<FormState> {
  const wishlistId = Number(formData.get("wishlistId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canEditItems) return { error: "You cannot add items to this wishlist." };

  const parsed = parseItemForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const result = addItem(wishlistId, parsed.input);
  if (!result.ok) return { error: result.error };

  revalidateWishlist(access.wishlist.slug);
  redirect(`/w/${access.wishlist.slug}`);
}

export async function updateItemAction(_state: FormState, formData: FormData): Promise<FormState> {
  const wishlistId = Number(formData.get("wishlistId"));
  const itemId = Number(formData.get("itemId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canEditItems) return { error: "You cannot edit this wishlist." };

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId) return { error: "Item not found." };
  if (item.deletedAt) return { error: "This item has been deleted." };

  const parsed = parseItemForm(formData);
  if (!parsed.ok) return { error: parsed.error };

  const unclaim = formData.get("unclaim") === "on";
  updateItem(itemId, wishlistId, parsed.input, { unclaim });
  revalidateWishlist(access.wishlist.slug);
  redirect(`/w/${access.wishlist.slug}`);
}

export async function deleteItemAction(formData: FormData): Promise<void> {
  const wishlistId = Number(formData.get("wishlistId"));
  const itemId = Number(formData.get("itemId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canManage) return;

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId || item.deletedAt) return;

  if (formData.get("mode") === "permanent") {
    permanentlyDeleteItem(itemId, wishlistId);
  } else {
    softDeleteItem(itemId, wishlistId);
  }
  revalidateWishlist(access.wishlist.slug);
  redirect(`/w/${access.wishlist.slug}`);
}

export async function restoreItemAction(formData: FormData): Promise<void> {
  const wishlistId = Number(formData.get("wishlistId"));
  const itemId = Number(formData.get("itemId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canManage) return;

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId || !item.deletedAt) return;

  restoreItem(itemId, wishlistId);
  revalidateWishlist(access.wishlist.slug);
  revalidatePath(`/w/${access.wishlist.slug}/settings`);
}

export async function permanentlyDeleteItemAction(formData: FormData): Promise<void> {
  const wishlistId = Number(formData.get("wishlistId"));
  const itemId = Number(formData.get("itemId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canManage) return;

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId) return;

  permanentlyDeleteItem(itemId, wishlistId);
  revalidateWishlist(access.wishlist.slug);
  revalidatePath(`/w/${access.wishlist.slug}/settings`);
}

export async function copyItemAction(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const viewer = await requireViewer("/");
  const sourceWishlistId = Number(formData.get("sourceWishlistId"));
  const itemId = Number(formData.get("itemId"));
  const targetWishlistId = Number(formData.get("targetWishlistId"));

  if (!sourceWishlistId || !itemId || !targetWishlistId) {
    return { error: "Choose a wishlist to copy this item to." };
  }
  if (sourceWishlistId === targetWishlistId) {
    return { error: "Choose a different wishlist." };
  }

  const sourceAccess = getWishlistAccess(sourceWishlistId, viewer.id);
  if (!sourceAccess?.canView) return { error: "This item is not available." };

  const item = getItem(itemId);
  if (!item || item.wishlistId !== sourceWishlistId || item.deletedAt) {
    return { error: "This item is no longer available to copy." };
  }

  const targetAccess = getWishlistAccess(targetWishlistId, viewer.id);
  if (!targetAccess?.canEditItems) {
    return { error: "You cannot add items to that wishlist." };
  }

  const result = copyItem(itemId, targetWishlistId);
  if (!result.ok) return { error: result.error };

  revalidatePath(`/w/${targetAccess.wishlist.slug}`);
  revalidatePath("/");
  revalidatePath("/shared");
  return { ok: true, message: `Copied to “${targetAccess.wishlist.title}”.` };
}

export async function unclaimItemAction(formData: FormData): Promise<void> {
  const wishlistId = Number(formData.get("wishlistId"));
  const itemId = Number(formData.get("itemId"));
  const viewer = await requireViewer("/");
  const access = getWishlistAccess(wishlistId, viewer.id);
  if (!access?.canEditItems) return;

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId || item.deletedAt) return;

  unclaimItem(itemId, wishlistId);
  revalidateWishlist(access.wishlist.slug);
}

export async function claimItemAction(
  itemId: number,
  wishlistId: number,
  rawName: string,
): Promise<ClaimResult> {
  const ip = await getRequestIp();
  if (!checkRateLimit(`claim:${ip}`, 30, 60 * 1000)) {
    return { ok: false, error: "Too many claims in a short time. Try again in a minute." };
  }

  const name = rawName.replace(/\s+/g, " ").trim().slice(0, 40);
  if (!name) return { ok: false, error: "Enter your name so others know who claimed it." };

  const viewer = await getViewer();
  const access = getWishlistAccess(wishlistId, viewer?.id ?? null);
  if (!access?.canView) return { ok: false, error: "This wishlist is not available." };
  if (access.isOwner) return { ok: false, error: "You cannot claim an item on your own wishlist." };

  const item = getItem(itemId);
  if (!item || item.wishlistId !== wishlistId) return { ok: false, error: "Item not found." };
  if (item.deletedAt) return { ok: false, error: "This item has been deleted." };

  const claimed = claimItem(itemId, wishlistId, name, viewer?.id ?? null);
  if (!claimed) return { ok: false, error: "Someone has already claimed this item." };

  revalidatePath(`/w/${access.wishlist.slug}`);
  return { ok: true };
}

"use client";

import { useMemo, useState } from "react";
import type { VintedItem } from "@/lib/vinted";
import { CheckIcon, ExternalIcon, HeartIcon, SearchIcon, XIcon } from "@/components/icons";

export type PickerItem = VintedItem & { added: boolean };

type Props = {
  wishlistId: number;
  wishlistTitle: string;
  items: PickerItem[];
  emptySelection: boolean;
  action: (formData: FormData) => void | Promise<void>;
};

function formatPrice(price: string | null, currency: string): string | null {
  if (price == null) return null;
  const value = Number(price);
  if (!Number.isFinite(value)) return null;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(value);
  } catch {
    return `${price} ${currency}`;
  }
}

function ItemState({ item }: { item: PickerItem }) {
  if (item.added) return <span className="chip">In wishlist</span>;
  if (!item.available) return <span className="chip">Sold or hidden</span>;
  if (item.reserved) return <span className="chip">Reserved</span>;
  return null;
}

export function VintedPicker({
  wishlistId,
  wishlistTitle,
  items,
  emptySelection,
  action,
}: Props) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [query, setQuery] = useState("");
  const [showSold, setShowSold] = useState(false);

  const soldCount = items.filter((item) => !item.available).length;
  const selectable = items.filter((item) => !item.added && item.available).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      if (!showSold && !item.available) return false;
      if (!needle) return true;
      return [item.title, item.brand, item.size, item.condition]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [items, query, showSold]);

  function toggle(id: number) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(
      new Set(items.filter((item) => !item.added && item.available).map((item) => item.id)),
    );
  }

  function clearAll() {
    setSelected(new Set());
  }

  return (
    <div className="pb-28">
      <div className="sticky top-0 z-10 -mx-2 mb-3 bg-bg/85 px-2 pb-2 pt-2 backdrop-blur-[10px]">
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search favourites"
            className="input pl-9 pr-10 [&::-webkit-search-cancel-button]:hidden"
            aria-label="Search Vinted favourites"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted transition hover:bg-raised hover:text-ink"
              aria-label="Clear search"
            >
              <XIcon className="size-4" />
            </button>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted">
          <span>
            {selected.size} of {selectable} selected
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {soldCount > 0 ? (
              <>
                <button
                  type="button"
                  className="underline underline-offset-4"
                  onClick={() => setShowSold((current) => !current)}
                  aria-pressed={showSold}
                >
                  {showSold ? "Hide sold items" : "Show sold items"} ({soldCount})
                </button>
                <span aria-hidden="true" className="text-line">
                  |
                </span>
              </>
            ) : null}
            <button type="button" className="underline underline-offset-4" onClick={selectAll}>
              Select all
            </button>
            <button type="button" className="underline underline-offset-4" onClick={clearAll}>
              Clear
            </button>
          </div>
        </div>
      </div>

      {emptySelection ? (
        <p className="mb-3 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-muted">
          Pick at least one item to add.
        </p>
      ) : null}

      <ul className="space-y-2">
        {visible.map((item) => {
          const checked = selected.has(item.id);
          const sold = !item.available;
          const price = formatPrice(item.price, item.currency);
          const meta = [item.brand, item.size, item.condition].filter(Boolean).join(" · ");
          return (
            <li
              key={item.id}
              className={`overflow-hidden rounded-xl border ${
                sold
                  ? "border-dashed border-danger/60 bg-danger/5"
                  : checked
                    ? "border-line bg-raised/70"
                    : "border-line bg-surface/40"
              }`}
            >
              <label className="flex cursor-pointer items-start gap-3 px-3 py-3">
                <input
                  type="checkbox"
                  className="mt-5 size-4 shrink-0 accent-[rgb(var(--accent))]"
                  checked={checked}
                  disabled={item.added}
                  onChange={() => toggle(item.id)}
                  aria-label={item.title}
                />
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="size-16 shrink-0 rounded-lg border border-line object-cover"
                  />
                ) : (
                  <span className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-line bg-raised text-muted">
                    <HeartIcon className="size-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug text-ink">
                    {item.title}
                  </span>
                  {meta ? (
                    <span className="mt-0.5 block truncate text-xs text-muted">{meta}</span>
                  ) : null}
                  <span className="mt-1 flex flex-wrap items-center gap-2">
                    {price ? <span className="text-sm text-ink">{price}</span> : null}
                    <ItemState item={item} />
                  </span>
                </span>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-5 text-muted hover:text-ink"
                    aria-label={`Open ${item.title} on Vinted`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <ExternalIcon className="size-4" />
                  </a>
                ) : null}
              </label>
            </li>
          );
        })}
      </ul>

      {visible.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {query.trim()
            ? `No favourites match “${query}”.`
            : showSold
              ? "No items to show."
              : "No available items right now. Try showing sold items."}
        </p>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-[10px]">
        <div className="container-page flex items-center justify-between gap-3 px-0">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">
              {selected.size} item{selected.size === 1 ? "" : "s"}
            </p>
            <p className="truncate text-xs text-muted">to “{wishlistTitle}”</p>
          </div>
          <form action={action}>
            <input type="hidden" name="wishlistId" value={wishlistId} />
            {[...selected].map((id) => (
              <input key={id} type="hidden" name="ids" value={id} />
            ))}
            <button type="submit" className="btn btn-primary" disabled={selected.size === 0}>
              <CheckIcon className="size-4" />
              Add items
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  permanentlyDeleteItemAction,
  restoreItemAction,
} from "@/app/actions/items";
import { ConfirmForm } from "./confirm-form";
import { TrashIcon } from "./icons";

type DeletedItem = {
  id: number;
  title: string;
  deletedLabel: string;
};

export function DeletedItemsSection({
  wishlistId,
  items,
}: {
  wishlistId: number;
  items: DeletedItem[];
}) {
  const [show, setShow] = useState(false);

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted">
        No deleted items. Items you delete will appear here for recovery.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line bg-raised/60 px-3.5 py-3">
        <span>
          <span className="block text-sm font-medium text-ink">Show deleted items</span>
          <span className="mt-0.5 block text-xs text-muted">
            {items.length} deleted {items.length === 1 ? "item" : "items"} can be restored.
          </span>
        </span>
        <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
          <input
            type="checkbox"
            role="switch"
            checked={show}
            onChange={(event) => setShow(event.target.checked)}
            className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
            aria-controls="deleted-items-list"
          />
          <span className="pointer-events-none absolute inset-0 rounded-full bg-line transition-colors peer-checked:bg-accent" />
          <span className="pointer-events-none absolute left-0.5 top-0.5 size-4 rounded-full bg-white shadow-sm ring-1 ring-black/10 transition-transform peer-checked:translate-x-4" />
        </span>
      </label>

      {show ? (
        <ul
          id="deleted-items-list"
          className="divide-y divide-line overflow-hidden rounded-xl border border-dashed border-muted/50"
        >
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted">Deleted {item.deletedLabel}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <form action={restoreItemAction}>
                  <input type="hidden" name="wishlistId" value={wishlistId} />
                  <input type="hidden" name="itemId" value={item.id} />
                  <button type="submit" className="btn btn-secondary btn-sm">
                    Restore
                  </button>
                </form>
                <ConfirmForm
                  action={permanentlyDeleteItemAction}
                  hidden={{ wishlistId, itemId: item.id }}
                  title="Delete this item permanently?"
                  description={`“${item.title}” will be removed for good. This cannot be undone.`}
                  confirmLabel="Delete permanently"
                  triggerLabel={
                    <>
                      <TrashIcon className="size-4" />
                      Delete permanently
                    </>
                  }
                  triggerClassName="btn btn-danger-ghost btn-sm"
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

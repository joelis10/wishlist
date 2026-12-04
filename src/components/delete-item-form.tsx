"use client";

import { useState } from "react";
import { deleteItemAction } from "@/app/actions/items";
import { TrashIcon } from "./icons";
import { Modal } from "./modal";

type Props = {
  wishlistId: number;
  itemId: number;
  itemTitle: string;
};

export function DeleteItemForm({ wishlistId, itemId, itemTitle }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <form action={deleteItemAction}>
      <input type="hidden" name="wishlistId" value={wishlistId} />
      <input type="hidden" name="itemId" value={itemId} />
      <button
        type="button"
        className="btn btn-danger-ghost btn-sm"
        onClick={() => setOpen(true)}
      >
        <TrashIcon className="size-4" />
        Delete item
      </button>

      {open ? (
        <Modal
          open={open}
          onClose={() => setOpen(false)}
          title="Delete this item?"
          size="md"
          footer={
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                className="btn btn-secondary whitespace-nowrap"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                name="mode"
                value="soft"
                className="btn btn-danger-ghost whitespace-nowrap"
              >
                Delete for 14 days
              </button>
              <button
                type="submit"
                name="mode"
                value="permanent"
                className="btn btn-danger whitespace-nowrap"
              >
                Delete permanently
              </button>
            </div>
          }
        >
          <div className="space-y-3 pb-2 text-sm leading-relaxed text-muted">
            <p>
              “{itemTitle}” will be hidden from you, but other people with the link can still see it
              for 14 days. They will see that it was deleted.
            </p>
            <p>
              You can restore it or delete it permanently from this wishlist’s settings if you change
              your mind.
            </p>
          </div>
        </Modal>
      ) : null}
    </form>
  );
}

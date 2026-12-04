"use client";

import { useActionState } from "react";
import { copyItemAction } from "@/app/actions/items";
import type { CopyTarget } from "@/lib/items";
import { FormMessage } from "./form-message";
import { Modal } from "./modal";
import { SubmitButton } from "./submit-button";

type Props = {
  itemId: number;
  itemTitle: string;
  sourceWishlistId: number;
  targets: CopyTarget[];
  onClose: () => void;
};

export function CopyItemModal({
  itemId,
  itemTitle,
  sourceWishlistId,
  targets,
  onClose,
}: Props) {
  const [state, action] = useActionState(copyItemAction, {});

  return (
    <Modal
      open
      onClose={onClose}
      title="Copy to wishlist"
      size="sm"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
          {targets.length > 0 ? (
            <SubmitButton
              className="btn btn-primary"
              pendingText="Copying…"
              form="copy-item-form"
              disabled={state.ok}
            >
              Copy item
            </SubmitButton>
          ) : null}
        </div>
      }
    >
      <form id="copy-item-form" action={action} className="space-y-4 pb-2">
        <input type="hidden" name="sourceWishlistId" value={sourceWishlistId} />
        <input type="hidden" name="itemId" value={itemId} />

        {targets.length > 0 ? (
          <>
            <p className="text-sm leading-relaxed text-muted">
              Copy “{itemTitle}” with the same details to another wishlist you can edit. Its claim
              status will not be copied.
            </p>
            <div>
              <label htmlFor={`copy-target-${itemId}`} className="label">
                Destination wishlist
              </label>
              <select
                id={`copy-target-${itemId}`}
                name="targetWishlistId"
                className="input"
                defaultValue={targets[0]?.id}
              >
                {targets.map((target) => (
                  <option key={target.id} value={target.id}>
                    {target.title}
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <p className="text-sm leading-relaxed text-muted">
            You need another wishlist you can edit before you can copy this item.
          </p>
        )}

        <FormMessage state={state} />
      </form>
    </Modal>
  );
}

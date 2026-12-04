"use client";

import { useActionState, useState } from "react";
import { copyItemAction } from "@/app/actions/items";
import type { CopyTarget } from "@/lib/items";
import { CopyIcon } from "./icons";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";

type Props = {
  itemId: number;
  itemTitle: string;
  sourceWishlistId: number;
  targets: CopyTarget[];
};

export function CopyItemSection({
  itemId,
  itemTitle,
  sourceWishlistId,
  targets,
}: Props) {
  const [state, action] = useActionState(copyItemAction, {});
  const [targetId, setTargetId] = useState(targets[0] ? String(targets[0].id) : "");
  const selected = targets.find((target) => String(target.id) === targetId);
  const duplicate = Boolean(
    selected?.itemTitles.some(
      (title) => title.trim().toLowerCase() === itemTitle.trim().toLowerCase(),
    ),
  );

  if (targets.length === 0) {
    return (
      <p className="text-sm text-muted">
        You need another wishlist you can edit before you can copy this item.
      </p>
    );
  }

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="sourceWishlistId" value={sourceWishlistId} />
      <input type="hidden" name="itemId" value={itemId} />

      <div>
        <label htmlFor={`copy-target-${itemId}`} className="label">
          Copy to
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            id={`copy-target-${itemId}`}
            name="targetWishlistId"
            className="input flex-1"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
          >
            {targets.map((target) => (
              <option key={target.id} value={target.id}>
                {target.title}
              </option>
            ))}
          </select>
          <SubmitButton
            className="btn btn-secondary whitespace-nowrap"
            pendingText="Copying…"
            disabled={state.ok}
          >
            <CopyIcon className="size-4" />
            {duplicate ? "Copy anyway" : "Copy item"}
          </SubmitButton>
        </div>
      </div>

      {duplicate ? (
        <p className="text-sm text-danger">
          “{itemTitle}” is already in {selected?.title}. Copying will create a duplicate.
        </p>
      ) : null}

      <p className="text-xs text-muted">Copies the saved item details. Claim status is not copied.</p>
      <FormMessage state={state} />
    </form>
  );
}

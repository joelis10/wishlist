import {
  permanentlyDeleteItemAction,
  restoreItemAction,
} from "@/app/actions/items";
import { ConfirmForm } from "./confirm-form";
import { ChevronDownIcon, TrashIcon } from "./icons";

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
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted">
        No deleted items. Items you delete will appear here for recovery.
      </p>
    );
  }

  return (
    <details className="group rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-3.5 py-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-sm font-medium text-ink">Show deleted items</span>
          <span className="mt-0.5 block text-xs text-muted">
            {items.length} deleted {items.length === 1 ? "item" : "items"} can be restored.
          </span>
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>

      <ul className="space-y-3 border-t border-line p-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-xl border border-dashed border-danger/60 bg-danger/5 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted">Deleted {item.deletedLabel}</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <ConfirmForm
                  action={restoreItemAction}
                  hidden={{ wishlistId, itemId: item.id }}
                  title="Restore this item?"
                  description={`“${item.title}” will be visible on the wishlist again.`}
                  confirmLabel="Restore"
                  triggerLabel="Restore"
                  triggerClassName="btn btn-secondary btn-sm"
                />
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
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}

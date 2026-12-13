"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "./modal";

type Props = {
  open: boolean;
  count: number;
  login: string | null;
  kind: "initial" | "update";
  added: number;
  removed: number;
};

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function VintedConnectedModal({ open, count, login, kind, added, removed }: Props) {
  const router = useRouter();
  const [visible, setVisible] = useState(open);

  if (!visible) return null;

  function close() {
    setVisible(false);
    router.replace("/settings#vinted", { scroll: false });
  }

  let diff: string | null = null;
  if (kind === "update") {
    if (added > 0 && removed > 0) {
      diff = `Added ${plural(added, "new item")} and removed ${removed}.`;
    } else if (added > 0) {
      diff = `Added ${plural(added, "new item")}.`;
    } else if (removed > 0) {
      diff = `Removed ${plural(removed, "item")}.`;
    } else {
      diff = "No changes since your last update.";
    }
  }

  return (
    <Modal
      open={visible}
      onClose={close}
      title={kind === "update" ? "Vinted updated" : "Vinted connected"}
      size="md"
      footer={
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary" onClick={close}>
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-2 text-sm leading-relaxed text-muted">
        <p>
          Found <strong className="text-ink">{plural(count, "favourite")}</strong>
          {login ? (
            <>
              {" "}
              from <span className="text-ink">@{login}</span>
            </>
          ) : null}
          .
        </p>

        {diff ? <p>{diff}</p> : null}

        <p>
          Open a wishlist, tap <strong className="text-ink">Add item</strong>, then choose{" "}
          <strong className="text-ink">Add from Vinted wishlist</strong> to pick what to import.
        </p>
      </div>
    </Modal>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { claimsCookieName, claimsCookiePath } from "@/lib/claims";
import { Modal } from "./modal";

type Props = {
  wishlistId: number;
  wishlistSlug: string;
  asGuest: boolean;
};

export function ClaimsViewToggle({ wishlistId, wishlistSlug, asGuest }: Props) {
  const router = useRouter();
  const [confirmGuest, setConfirmGuest] = useState(false);

  function setMode(mode: "owner" | "guest") {
    if ((mode === "guest") === asGuest) return;
    const value = mode === "guest" ? "owner-guest" : "owner";
    document.cookie = `${claimsCookieName(wishlistId)}=${value}; path=${claimsCookiePath(
      wishlistSlug,
    )}; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
  }

  return (
    <div
      className="inline-flex shrink-0 rounded-full border border-line bg-raised p-1"
      role="group"
      aria-label="Claims view"
    >
      <button
        type="button"
        onClick={() => setMode("owner")}
        aria-pressed={!asGuest}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
          !asGuest ? "bg-surface text-ink shadow-soft" : "text-muted hover:text-ink"
        }`}
      >
        Owner
      </button>
      <button
        type="button"
        onClick={() => {
          if (!asGuest) setConfirmGuest(true);
        }}
        aria-pressed={asGuest}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
          asGuest ? "bg-surface text-ink shadow-soft" : "text-muted hover:text-ink"
        }`}
      >
        Guest
      </button>

      {confirmGuest ? (
        <Modal
          open
          onClose={() => setConfirmGuest(false)}
          title="Switch to guest view?"
          size="sm"
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmGuest(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setConfirmGuest(false);
                  setMode("guest");
                }}
              >
                Switch to guest
              </button>
            </div>
          }
        >
          <p className="pb-2 text-sm leading-relaxed text-muted">
            You will be able to see which items have been claimed. You can switch back to owner
            view at any time.
          </p>
        </Modal>
      ) : null}
    </div>
  );
}

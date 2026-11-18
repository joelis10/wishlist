"use client";

import { useRouter } from "next/navigation";
import { claimsCookieName, claimsCookiePath } from "@/lib/claims";

type Props = {
  wishlistId: number;
  wishlistSlug: string;
  asGuest: boolean;
};

export function ClaimsViewToggle({ wishlistId, wishlistSlug, asGuest }: Props) {
  const router = useRouter();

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
        onClick={() => setMode("guest")}
        aria-pressed={asGuest}
        className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
          asGuest ? "bg-surface text-ink shadow-soft" : "text-muted hover:text-ink"
        }`}
      >
        Guest
      </button>
    </div>
  );
}

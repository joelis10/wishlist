"use client";

import { useEffect, useState } from "react";

type Props = {
  added: number;
  skipped: number;
  capped: number;
};

export function VintedImportToast({ added, skipped, capped }: Props) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    // Drop the result params so a refresh does not show the toast again.
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("imported");
      url.searchParams.delete("skipped");
      url.searchParams.delete("capped");
      window.history.replaceState({}, "", url.toString());
    } catch {
      // ignore
    }

    const timer = setTimeout(() => setVisible(false), 6000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const parts: string[] = [];
  if (added > 0) parts.push(`Added ${added} item${added === 1 ? "" : "s"} from Vinted.`);
  if (skipped > 0) parts.push(`${skipped} already here.`);
  if (capped > 0) parts.push(`${capped} not added because the wishlist is full.`);
  if (parts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => setVisible(false)}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md cursor-pointer rounded-2xl bg-accent/50 px-4 py-3 text-center text-sm leading-relaxed text-accent-ink shadow-[0_14px_34px_rgba(0,0,0,0.22)] ring-1 ring-black/10 backdrop-blur-[10px]"
    >
      {parts.join(" ")}
    </div>
  );
}

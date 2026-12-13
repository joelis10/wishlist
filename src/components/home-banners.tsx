"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HeartIcon, XIcon } from "./icons";
import { InstallBanner } from "./install-banner";

const VINTED_DISMISSED_KEY = "wishlist-vinted-banner-dismissed";
const INSTALL_DISMISSED_KEY = "wishlist-install-banner-dismissed";

type Mode = "loading" | "vinted" | "install" | "none";

export function HomeBanners({ vintedConnected }: { vintedConnected: boolean }) {
  const [mode, setMode] = useState<Mode>("loading");

  useEffect(() => {
    let vintedDismissed = false;
    let installDismissed = false;
    try {
      vintedDismissed = localStorage.getItem(VINTED_DISMISSED_KEY) === "1";
      installDismissed = localStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
    } catch {
      // ignore
    }

    if (!vintedConnected && !vintedDismissed) setMode("vinted");
    else if (!installDismissed) setMode("install");
    else setMode("none");
  }, [vintedConnected]);

  function dismissVinted() {
    try {
      localStorage.setItem(VINTED_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
    // The install banner waits for the next launch, so dismissing this one does
    // not immediately swap banners on the same screen.
    setMode("none");
  }

  if (mode === "vinted") {
    return (
      <section className="card mb-8 px-4 py-4 sm:px-5" aria-label="Set up Vinted">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg">Pull items from Vinted</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
              Add a bookmark, then choose things from your Vinted wishlist instead of typing them in
              again.
            </p>
          </div>
          <button
            type="button"
            onClick={dismissVinted}
            className="-mr-2 -mt-2 rounded-full p-2 text-muted transition hover:bg-raised hover:text-ink"
            aria-label="Dismiss Vinted banner"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link href="/settings#vinted" className="btn btn-primary btn-sm">
            <HeartIcon className="size-4" />
            Set up Vinted
          </Link>
          <span className="text-xs text-muted">No Vinted login stored.</span>
        </div>
      </section>
    );
  }

  if (mode === "install") return <InstallBanner />;

  return null;
}

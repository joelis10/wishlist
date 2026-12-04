"use client";

import { useEffect, useRef, useState } from "react";
import { DownloadIcon, XIcon } from "./icons";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "wishlist-install-banner-dismissed";

export function InstallBanner() {
  const [visible, setVisible] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      // ignore
    }
    if (standalone || dismissed) return;

    setVisible(true);

    function handlePrompt(event: Event) {
      event.preventDefault();
      promptRef.current = event as BeforeInstallPromptEvent;
    }

    function handleInstalled() {
      setVisible(false);
      try {
        localStorage.setItem(DISMISSED_KEY, "1");
      } catch {
        // ignore
      }
    }

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  }

  async function install() {
    const prompt = promptRef.current;
    if (!prompt) {
      setShowHelp((current) => !current);
      return;
    }

    await prompt.prompt();
    const choice = await prompt.userChoice;
    promptRef.current = null;
    if (choice.outcome === "accepted") {
      setVisible(false);
      try {
        localStorage.setItem(DISMISSED_KEY, "1");
      } catch {
        // ignore
      }
    }
  }

  if (!visible) return null;

  return (
    <section
      className="card mb-8 px-4 py-4 sm:px-5"
      aria-label="Install Wishlist"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg">Install Wishlist</h2>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
            Open it full screen, keep it one tap away on your home screen, and share product links
            straight into a wishlist on Android.
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="-mr-2 -mt-2 rounded-full p-2 text-muted transition hover:bg-raised hover:text-ink"
          aria-label="Dismiss install banner"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => void install()}>
          <DownloadIcon className="size-4" />
          Install
        </button>
        <span className="text-xs text-muted">No app store required.</span>
      </div>

      {showHelp ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Use your browser menu and choose <span className="font-medium text-ink">Install app</span>{" "}
          or <span className="font-medium text-ink">Add to Home Screen</span>.
        </p>
      ) : null}
    </section>
  );
}

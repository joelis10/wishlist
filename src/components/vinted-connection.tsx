"use client";

import { useEffect, useRef, useState } from "react";
import { disconnectVintedAction, regenerateVintedKeyAction } from "@/app/actions/vinted";
import { CheckIcon, CopyIcon, ExternalIcon, VintedIcon } from "@/components/icons";
import { ConfirmForm } from "@/components/confirm-form";

type Props = {
  login: string | null;
  count: number;
  lastSyncLabel: string | null;
  bookmarklet: string;
  snippet: string;
  favouritesUrl: string;
  openRefresh: boolean;
};

type Platform = "iphone" | "android" | "desktop";

const DESKTOP_STEPS = [
  "Show your bookmarks bar.",
  "Drag the Wishlist link below onto the bar. Nothing to edit.",
  "Later: on any Vinted page, click the bookmark. Chrome, Edge and Safari copy bookmarks to your phone, so this also covers mobile.",
];

const detailsClass = "rounded-xl border border-line bg-surface px-3 py-2";
const summaryClass = "cursor-pointer text-sm font-medium text-ink";
const stepNumberClass =
  "mt-[1.5px] flex size-5 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-ink";

export function VintedConnectionPanel({
  login,
  count,
  lastSyncLabel,
  bookmarklet,
  snippet,
  favouritesUrl,
  openRefresh,
}: Props) {
  const [platform, setPlatform] = useState<Platform>("iphone");
  const [copied, setCopied] = useState<"bookmarklet" | "snippet" | null>(null);
  const dragRef = useRef<HTMLAnchorElement>(null);
  const setupRef = useRef<HTMLDetailsElement>(null);
  const updateRef = useRef<HTMLDetailsElement>(null);

  // React cannot give <details> an "initially open" prop, so open it once when
  // the relevant state first applies and let the user close it afterwards.
  useEffect(() => {
    if (!login && setupRef.current) setupRef.current.open = true;
  }, [login]);

  useEffect(() => {
    if (openRefresh && updateRef.current) updateRef.current.open = true;
  }, [openRefresh]);

  // React refuses javascript: URLs in href, so set it after mount. The anchor only
  // exists when the desktop tab is selected, so re-run when the platform changes.
  useEffect(() => {
    dragRef.current?.setAttribute("href", bookmarklet);
  }, [bookmarklet, platform]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("android")) setPlatform("android");
    else if (!/iphone|ipad|ipod/.test(ua) && !ua.includes("mobile")) setPlatform("desktop");
  }, []);

  async function copy(value: string, kind: "bookmarklet" | "snippet") {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      const field = document.getElementById(
        kind === "bookmarklet" ? "vinted-bookmarklet" : "vinted-snippet",
      ) as HTMLTextAreaElement | null;
      field?.select();
      document.execCommand("copy");
      setCopied(kind);
    }
  }

  const mobile = platform !== "desktop";

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-line bg-raised/60 px-3.5 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">
              {login ? `@${login}` : "Vinted not connected yet"}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {count > 0
                ? `${count} favourite${count === 1 ? "" : "s"} saved${lastSyncLabel ? ` · ${lastSyncLabel}` : ""}`
                : "Run the bookmark once to read your favourites"}
            </p>
          </div>
          {login ? (
            <div className="flex flex-wrap gap-2">
              <ConfirmForm
                action={regenerateVintedKeyAction}
                title="Replace the bookmark key?"
                description="Your current bookmark stops working. You will need to add the new bookmarklet to each device."
                triggerLabel="Replace key"
                triggerClassName="btn btn-ghost btn-sm"
                confirmLabel="Replace key"
              />
              <ConfirmForm
                action={disconnectVintedAction}
                title="Disconnect Vinted?"
                description="This clears the saved favourites and stops the bookmark working. You can set it up again at any time."
                triggerLabel="Disconnect"
                triggerClassName="btn btn-danger-ghost btn-sm"
                confirmLabel="Disconnect"
              />
            </div>
          ) : null}
        </div>
      </div>

      {login ? (
        <details ref={updateRef} id="vinted-update" className={detailsClass}>
          <summary className={summaryClass}>Update connection</summary>
          <ol className="mt-3 space-y-2 text-sm text-muted">
            <li className="flex gap-2">
              <span className={stepNumberClass}>1</span>
              <span className="leading-relaxed">
                Open your Vinted wishlist.
                <span className="mt-2 block">
                  <a
                    href={favouritesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-vinted btn-sm"
                  >
                    <VintedIcon className="size-3.5" />
                    Open Vinted
                  </a>
                </span>
              </span>
            </li>
            <li className="flex gap-2">
              <span className={stepNumberClass}>2</span>
              <span className="leading-relaxed">
                Tap your Wishlist bookmark. A popup appears with progress, then brings you back here
                with an updated list.
              </span>
            </li>
          </ol>
        </details>
      ) : null}

      <details ref={setupRef} className={detailsClass}>
        <summary className={summaryClass}>Set up this device</summary>

        <div className="mt-3">
          <div className="flex gap-1 rounded-full border border-line bg-surface p-1 text-[13px]">
            {(["iphone", "android", "desktop"] as Platform[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setPlatform(option)}
                className={`flex-1 rounded-full px-3 py-1.5 font-medium transition ${
                  platform === option
                    ? "bg-raised text-ink shadow-soft"
                    : "text-muted hover:text-ink"
                }`}
              >
                {option === "iphone" ? "iPhone" : option === "android" ? "Android" : "Computer"}
              </button>
            ))}
          </div>

          {platform === "iphone" ? (
            <details className={`${detailsClass} mt-3`}>
              <summary className={summaryClass}>Prefer an iPhone shortcut?</summary>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                In Shortcuts, create a shortcut with{" "}
                <strong className="text-ink">Run JavaScript on Web Page</strong> and paste this
                script into it. Run it from Safari&apos;s share sheet while on Vinted.
              </p>
              <textarea
                id="vinted-snippet"
                readOnly
                value={snippet}
                rows={6}
                spellCheck={false}
                className="input mt-2 w-full font-mono text-[11px] leading-relaxed"
                onFocus={(event) => event.currentTarget.select()}
                aria-label="iOS Shortcut script"
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-2"
                onClick={() => void copy(snippet, "snippet")}
              >
                {copied === "snippet" ? (
                  <CheckIcon className="size-3.5" />
                ) : (
                  <CopyIcon className="size-3.5" />
                )}
                {copied === "snippet" ? "Copied" : "Copy script"}
              </button>
            </details>
          ) : null}

          {mobile ? (
            <ol className="mt-3 space-y-2 text-sm text-muted">
              <li className="flex gap-2">
                <span className={stepNumberClass}>1</span>
                <span className="leading-relaxed">
                  Copy the bookmark with this button:{" "}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm ml-1 w-[8.75rem] align-middle"
                    onClick={() => void copy(bookmarklet, "bookmarklet")}
                  >
                    {copied === "bookmarklet" ? (
                      <CheckIcon className="size-3.5" />
                    ) : (
                      <CopyIcon className="size-3.5" />
                    )}
                    {copied === "bookmarklet" ? "Copied" : "Copy bookmark"}
                  </button>
                </span>
              </li>
              <li className="flex gap-2">
                <span className={stepNumberClass}>2</span>
                <span className="leading-relaxed">
                  Save this page as a bookmark. You can usually do this by tapping the three dots in
                  the top or bottom corners, then tapping the star icon. If you have Wishlist
                  installed as an app, you&apos;ll need to first open Chrome or Safari.
                </span>
              </li>
              <li className="flex gap-2">
                <span className={stepNumberClass}>3</span>
                <span className="leading-relaxed">
                  Edit the bookmark, replacing the URL with the bookmark you copied. Make sure the
                  bookmark URL is empty before you paste. Feel free to change the name to something
                  more like “Pull from Vinted”.
                </span>
              </li>
              <li className="flex gap-2">
                <span className={stepNumberClass}>4</span>
                <span className="leading-relaxed">
                  Visit your Vinted wishlist{" "}
                  <a
                    href={favouritesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-vinted btn-sm ml-1 align-middle"
                  >
                    <VintedIcon className="size-3.5" />
                    Open Vinted
                  </a>{" "}
                  and tap on the bookmark you just saved. You can find the bookmark usually in the
                  same three dot menu, under Bookmarks. A popup should appear at the bottom of your
                  screen with progress, then navigate you back here. If you don’t see any popup or it
                  doesn’t show your account is connected above, please contact the server owner.
                </span>
              </li>
            </ol>
          ) : (
            <>
              <ol className="mt-3 space-y-2 text-sm text-muted">
                {DESKTOP_STEPS.map((step, index) => (
                  <li key={step} className="flex gap-2">
                    <span className={stepNumberClass}>{index + 1}</span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line bg-surface px-3 py-2.5">
                <a
                  ref={dragRef}
                  draggable
                  className="inline-flex cursor-grab items-center gap-1.5 rounded-full border border-line bg-raised px-3 py-1.5 text-sm font-medium text-ink"
                  title="Drag to your bookmarks bar"
                >
                  <VintedIcon className="size-4" />
                  Wishlist
                </a>
                <span className="text-xs text-muted">
                  Drag this to your bookmarks bar. Clicking it here only reminds you to open Vinted.
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-muted">
                Prefer not to drag?{" "}
                <a
                  href="/api/vinted/bookmarks"
                  className="text-ink underline decoration-line underline-offset-4 hover:decoration-accent"
                >
                  Download a bookmarks file
                </a>{" "}
                and import it once. Chrome, Edge, Firefox and Safari then copy it to your phone.
              </p>
            </>
          )}

          <details className={`${detailsClass} mt-3`}>
            <summary className={summaryClass}>Want to read the script before copying?</summary>
            <textarea
              id="vinted-bookmarklet"
              readOnly
              value={bookmarklet}
              rows={3}
              spellCheck={false}
              className="input mt-2 w-full font-mono text-[11px] leading-relaxed"
              onFocus={(event) => event.currentTarget.select()}
              aria-label="Vinted bookmarklet"
            />
          </details>

          <p className="mt-3 text-xs leading-relaxed text-muted">
            This uses Vinted&apos;s own web requests, so it can break if Vinted changes them. Only
            Wishlist&apos;s bookmark script is affected — the bookmark itself keeps working.
          </p>
        </div>
      </details>
    </div>
  );
}

import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { getPreferredCurrency } from "@/lib/currency";
import { getPublicVapidKey } from "@/lib/push";
import { getPreferredTheme } from "@/lib/theme";
import { listEditableWishlists } from "@/lib/wishlists";
import {
  buildBookmarklet,
  ensureVintedConnection,
  publicOrigin,
  vintedFavouritesUrl,
} from "@/lib/vinted";
import { buildBridgeScript } from "@/lib/vinted-bridge-script";
import { LogoutIcon } from "@/components/icons";
import { CurrencyForm } from "@/components/currency-form";
import { ThemeForm } from "@/components/theme-form";
import { DefaultWishlistForm } from "@/components/default-wishlist-form";
import { NotificationSettings } from "@/components/notification-settings";
import { PasswordForm } from "@/components/password-form";
import { VintedConnectionPanel } from "@/components/vinted-connection";
import { VintedConnectedModal } from "@/components/vinted-connected-modal";

export const dynamic = "force-dynamic";

export const metadata = { title: "Settings" };

type PageProps = { searchParams: Promise<{ vinted?: string }> };

function syncLabel(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return `synced ${new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(date)}`;
}

export default async function SettingsPage({ searchParams }: PageProps) {
  const viewer = await getViewer();
  const preferredCurrency = await getPreferredCurrency(viewer);
  const preferredTheme = await getPreferredTheme(viewer);
  const wishlists = viewer ? listEditableWishlists(viewer.id) : [];
  const publicKey = viewer ? getPublicVapidKey() : "";
  const vinted = viewer ? ensureVintedConnection(viewer.id) : null;
  const origin = await publicOrigin();
  const query = await searchParams;
  const justConnected = query.vinted === "connected" && Boolean(vinted?.snapshot);

  return (
    <div className="container-page max-w-2xl pb-24 pt-10 sm:pt-14">
      <h1 className="text-3xl">Settings</h1>

      <section className="mt-9 border-t border-line pt-7">
        <h2 className="mb-4 text-xl">Appearance</h2>
        <ThemeForm current={preferredTheme} />
      </section>

      <section className="mt-12 border-t border-line pt-7">
        <h2 className="mb-4 text-xl">Currency</h2>
        <CurrencyForm current={preferredCurrency} />
      </section>

      {viewer ? (
        <>
          <section className="mt-12 border-t border-line pt-7">
            <h2 className="mb-1.5 text-xl">Account</h2>
            <p className="mb-5 text-sm text-muted">
              Signed in as <span className="text-ink">{viewer.username}</span>
            </p>
            <PasswordForm />
          </section>

          <section className="mt-12 border-t border-line pt-7">
            <h2 className="mb-4 text-xl">Default wishlist</h2>
            <DefaultWishlistForm wishlists={wishlists} currentId={viewer.defaultWishlistId} />
          </section>

          <section className="mt-12 border-t border-line pt-7">
            <h2 className="mb-4 text-xl">Notifications</h2>
            <NotificationSettings publicKey={publicKey} enabled={viewer.notifyEnabled} />
          </section>

          <section id="vinted" className="mt-12 scroll-mt-24 border-t border-line pt-7">
            <h2 className="mb-2 text-xl">Vinted</h2>
            <p className="mb-4 text-sm leading-relaxed text-muted">
              Use a browser bookmark or iOS shortcut to easily add items from your Vinted wishlist.
              Wishlist will not access or modify your account details, it will only read the items
              currently on your Vinted wishlist.
            </p>
            <VintedConnectionPanel
              login={vinted?.vintedLogin ?? null}
              count={vinted?.snapshot?.items.length ?? 0}
              lastSyncLabel={syncLabel(vinted?.snapshotFetchedAt ?? null)}
              bookmarklet={vinted ? buildBookmarklet(vinted.bridgeKey, origin) : ""}
              snippet={vinted ? buildBridgeScript(vinted.bridgeKey, origin) : ""}
              origin={origin}
              favouritesUrl={vintedFavouritesUrl(vinted?.snapshot?.origin ?? null)}
            />
          </section>

          <section className="mt-12 border-t border-line pt-7">
            <form action={logoutAction}>
              <button type="submit" className="btn btn-danger-ghost btn-sm">
                <LogoutIcon className="size-4" />
                Sign out
              </button>
            </form>
          </section>
        </>
      ) : (
        <section className="mt-12 border-t border-line pt-7">
          <p className="text-sm text-muted">
            <Link href="/login?next=%2Fsettings" className="text-ink underline decoration-line underline-offset-4 hover:decoration-accent">
              Sign in
            </Link>{" "}
            to manage your account.
          </p>
        </section>
      )}

      {justConnected && vinted?.snapshot ? (
        <VintedConnectedModal
          open
          count={vinted.snapshot.items.length}
          login={vinted.vintedLogin}
          items={vinted.snapshot.items.slice(0, 3).map((item) => ({
            id: item.id,
            title: item.title,
            price: item.price,
            currency: item.currency,
            image: item.image,
          }))}
        />
      ) : null}
    </div>
  );
}

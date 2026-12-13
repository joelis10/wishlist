/**
 * The script that runs on vinted.co.uk (and every other Vinted country site) when
 * the user taps their Wishlist bookmark. It is served from our own origin so it
 * can be updated without the user reinstalling the bookmark.
 *
 * Messages are rendered as an in-page panel rather than alert(): Firefox only
 * allows alert() with a current user gesture, and this script runs from an
 * asynchronously loaded <script>, so alert() is silently dropped there.
 */
const PANEL_ID = "wishlist-vinted-bridge";

function panelStyles(): string {
  return [
    "position:fixed",
    "left:50%",
    "bottom:24px",
    "transform:translateX(-50%)",
    "z-index:2147483647",
    "max-width:min(92vw,420px)",
    "padding:12px 16px",
    "border-radius:14px",
    "background:#241e1a",
    "color:#fff8f2",
    "font:14px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif",
    "box-shadow:0 14px 34px rgba(0,0,0,.38)",
    "text-align:center",
  ].join(";");
}

export function buildBridgeScript(bridgeKey: string, baseUrl: string): string {
  const key = JSON.stringify(bridgeKey);
  const base = JSON.stringify(baseUrl.replace(/\/+$/, ""));

  return `(function () {
  if (window.__wishlistBridgeRunning) return;

  var KEY = ${key};
  var BASE = ${base};
  var PANEL_ID = ${JSON.stringify(PANEL_ID)};

  function panel(message) {
    var el = document.getElementById(PANEL_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = PANEL_ID;
      el.setAttribute("data-wishlist-bridge", "1");
      el.style.cssText = ${JSON.stringify(panelStyles())};
      (document.body || document.documentElement).appendChild(el);
    }
    el.textContent = message;
    return el;
  }

  function dismiss(el, delay) {
    setTimeout(function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }, delay);
  }

  var host = location.hostname.replace(/^www\\./, "");
  if (!/(^|\\.)vinted\\.[a-z]{2,}(\\.[a-z]{2,})?$/i.test(host)) {
    dismiss(panel("Open Vinted first, then run the Wishlist bookmark."), 6000);
    return;
  }

  window.__wishlistBridgeRunning = true;
  var el = panel("Connecting to Wishlist…");

  function say(message) {
    el.textContent = message;
  }

  function fail(message) {
    window.__wishlistBridgeRunning = false;
    say(message);
    dismiss(el, 9000);
  }

  (async function () {
    try {
      var api = "https://core." + host;
      var meResponse = await fetch(api + "/api/v2/users/current", {
        credentials: "include",
        headers: { accept: "application/json" }
      });

      if (meResponse.status === 401 || meResponse.status === 403) {
        fail("Log in to Vinted, then tap the Wishlist bookmark again.");
        return;
      }
      if (!meResponse.ok) {
        fail("Vinted did not respond (" + meResponse.status + "). Try again in a moment.");
        return;
      }

      var me = (await meResponse.json()).user || {};
      if (!me.id) {
        fail("Could not read your Vinted account. Log in and try again.");
        return;
      }

      var items = [];
      var seen = {};
      var page = 1;
      var totalPages = 1;

      while (page <= totalPages && page <= 30) {
        say(page === 1 ? "Reading your Vinted favourites…" : "Reading favourites, page " + page + "…");
        var response = await fetch(
          api + "/api/v2/users/" + encodeURIComponent(me.id) + "/items/favourites?page=" + page + "&per_page=96",
          { credentials: "include", headers: { accept: "application/json" } }
        );

        if (response.status === 401 || response.status === 403) {
          fail("Your Vinted session ended. Log in again, then tap the bookmark.");
          return;
        }
        if (!response.ok) {
          fail("Vinted returned an error (" + response.status + "). Try again in a moment.");
          return;
        }

        var body = await response.json();
        var list = Array.isArray(body.items) ? body.items : [];
        totalPages = Number(body.pagination && body.pagination.total_pages) || 1;

        for (var i = 0; i < list.length; i += 1) {
          var entry = list[i];
          if (!entry || !entry.id || seen[entry.id]) continue;
          seen[entry.id] = true;
          items.push({
            id: entry.id,
            title: entry.title,
            url: entry.url,
            price: entry.price && entry.price.amount != null ? String(entry.price.amount) : null,
            currency: entry.price && entry.price.currency_code ? entry.price.currency_code : null,
            image: entry.photo && entry.photo.url ? entry.photo.url : null,
            brand: entry.brand_title || null,
            size: entry.size_title || null,
            condition: entry.status || null,
            available: entry.is_visible !== false && entry.is_closed !== true,
            reserved: entry.is_reserved === true
          });
        }

        page += 1;
        if (page <= totalPages) {
          await new Promise(function (resolve) { setTimeout(resolve, 120); });
        }
      }

      if (items.length === 0) {
        fail("No favourites were found on this Vinted account.");
        return;
      }

      say("Sending " + items.length + " favourites to Wishlist…");
      var saveResponse = await fetch(BASE + "/api/vinted/bridge?k=" + encodeURIComponent(KEY), {
        method: "POST",
        headers: { "content-type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({
          vinted_user_id: me.id,
          vinted_login: me.login || null,
          vinted_origin: location.origin,
          items: items
        }),
        credentials: "omit"
      });

      var result = await saveResponse.json().catch(function () { return {}; });
      if (!saveResponse.ok) {
        if (result.error === "no_session") {
          fail("Start from Wishlist: open a wishlist, tap “Pull from Vinted”, then run this bookmark.");
        } else {
          fail(result.error || "Wishlist could not save the favourites.");
        }
        return;
      }

      say("Sent " + items.length + " favourites. Opening Wishlist…");
      // Give the browser a moment to paint the final message before navigating.
      await new Promise(function (resolve) { setTimeout(resolve, 600); });
      window.__wishlistBridgeRunning = false;
      location.href = result.returnUrl;
    } catch (error) {
      fail("Could not reach Vinted: " + (error && error.message ? error.message : "network error"));
    }
  })();
})();`;
}

export function buildInvalidKeyScript(): string {
  return `(function () {
  var PANEL_ID = ${JSON.stringify(PANEL_ID)};
  var el = document.getElementById(PANEL_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = PANEL_ID;
    el.setAttribute("data-wishlist-bridge", "1");
    el.style.cssText = ${JSON.stringify(panelStyles())};
    (document.body || document.documentElement).appendChild(el);
  }
  el.textContent = "This Wishlist bookmark is no longer valid. Open Wishlist settings and set up Vinted again.";
  setTimeout(function () {
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }, 9000);
})();`;
}

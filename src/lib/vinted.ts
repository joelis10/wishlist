import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { config } from "./env";
import { getDb, nowIso, transaction } from "./db";
import { siteDomain } from "./validation";

export const VINTED_SOURCE = "vinted";
export const VINTED_MAX_ITEMS = 2000;
export const VINTED_STALE_MS = 7 * 24 * 60 * 60 * 1000;

const VINTED_HOST = /(^|\.)vinted\.[a-z]{2,}(\.[a-z]{2,})?$/i;

export type VintedItem = {
  id: number;
  title: string;
  url: string | null;
  price: string | null;
  currency: string;
  image: string | null;
  brand: string | null;
  size: string | null;
  condition: string | null;
  available: boolean;
  reserved: boolean;
};

export type VintedSnapshot = {
  fetchedAt: string;
  origin: string;
  login: string | null;
  vintedUserId: number | null;
  items: VintedItem[];
};

export type VintedConnection = {
  id: number;
  userId: number;
  vintedUserId: number | null;
  vintedLogin: string | null;
  bridgeKey: string;
  connectedAt: string | null;
  lastSyncAt: string | null;
  lastSyncKind: "initial" | "update" | null;
  lastSyncAdded: number;
  lastSyncRemoved: number;
  snapshot: VintedSnapshot | null;
  snapshotFetchedAt: string | null;
};

type ConnectionRow = {
  id: number;
  user_id: number;
  vinted_user_id: number | null;
  vinted_login: string | null;
  bridge_key: string;
  connected_at: string | null;
  last_sync_at: string | null;
  last_sync_kind: "initial" | "update" | null;
  last_sync_added: number | null;
  last_sync_removed: number | null;
  snapshot_json: string | null;
  snapshot_fetched_at: string | null;
};

function randomToken(bytes: number): string {
  return randomBytes(bytes).toString("base64url");
}

function isVintedHost(hostname: string): boolean {
  return VINTED_HOST.test(hostname);
}

function httpsUrl(value: unknown, max: number, requireVintedHost: boolean): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (requireVintedHost && !isVintedHost(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function plainText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function priceAmount(value: unknown): string | null {
  const raw = typeof value === "number" ? String(value) : plainText(value, 30);
  if (!raw) return null;
  const numeric = Number(raw.replace(",", "."));
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1_000_000) return null;
  return (Math.round(numeric * 100) / 100).toString();
}

function currencyCode(value: unknown): string {
  const raw = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-Z]{3}$/.test(raw) ? raw : config.defaultCurrency;
}

function parseSnapshotJson(value: string | null): VintedSnapshot | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as VintedSnapshot;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export type VintedPayload = {
  vintedUserId: number | null;
  vintedLogin: string | null;
  origin: string;
  items: VintedItem[];
};

export function parseVintedPayload(
  body: unknown,
): { ok: true; payload: VintedPayload } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid payload." };
  const raw = body as Record<string, unknown>;

  const origin = httpsUrl(raw.vinted_origin, 200, true);
  if (!origin) return { ok: false, error: "Unknown Vinted site." };

  const rawItems = raw.items;
  if (!Array.isArray(rawItems)) return { ok: false, error: "No favourites were sent." };
  if (rawItems.length === 0) {
    return {
      ok: true,
      payload: { vintedUserId: null, vintedLogin: null, origin, items: [] },
    };
  }
  if (rawItems.length > VINTED_MAX_ITEMS) {
    return { ok: false, error: `Too many items in one import (limit ${VINTED_MAX_ITEMS}).` };
  }

  const seen = new Set<number>();
  const items: VintedItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const id = Number(item.id);
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    const title = plainText(item.title, 300);
    if (!title) continue;
    seen.add(id);
    items.push({
      id,
      title,
      url: httpsUrl(item.url, 1000, true),
      price: priceAmount(item.price),
      currency: currencyCode(item.currency),
      image: httpsUrl(item.image, 2000, false),
      brand: plainText(item.brand, 120),
      size: plainText(item.size, 60),
      condition: plainText(item.condition, 80),
      available: item.available !== false,
      reserved: item.reserved === true,
    });
  }

  if (items.length === 0) return { ok: false, error: "No usable favourites were sent." };

  const rawId = Number(raw.vinted_user_id);
  return {
    ok: true,
    payload: {
      vintedUserId: Number.isInteger(rawId) && rawId > 0 ? rawId : null,
      vintedLogin: plainText(raw.vinted_login, 100),
      origin,
      items,
    },
  };
}

export async function publicOrigin(): Promise<string> {
  const headerStore = await headers();
  const host = (headerStore.get("x-forwarded-host") || headerStore.get("host") || "")
    .split(",")[0]
    .trim();
  const proto = (headerStore.get("x-forwarded-proto") || "").split(",")[0].trim();
  if (!host || !/^[a-z0-9.:[\]-]+$/i.test(host)) return config.appUrl;
  if (proto === "https" || proto === "http") return `${proto}://${host}`;
  return `${config.appUrl.startsWith("https://") ? "https" : "http"}://${host}`;
}

function mapConnection(row: ConnectionRow): VintedConnection {
  return {
    id: row.id,
    userId: row.user_id,
    vintedUserId: row.vinted_user_id,
    vintedLogin: row.vinted_login,
    bridgeKey: row.bridge_key,
    connectedAt: row.connected_at,
    lastSyncAt: row.last_sync_at,
    lastSyncKind: row.last_sync_kind ?? null,
    lastSyncAdded: Number(row.last_sync_added ?? 0),
    lastSyncRemoved: Number(row.last_sync_removed ?? 0),
    snapshot: parseSnapshotJson(row.snapshot_json),
    snapshotFetchedAt: row.snapshot_fetched_at,
  };
}

export function getVintedConnection(userId: number): VintedConnection | null {
  const row = getDb()
    .prepare("SELECT * FROM vinted_connections WHERE user_id = ?")
    .get(userId) as unknown as ConnectionRow | undefined;
  return row ? mapConnection(row) : null;
}

export function getVintedConnectionByKey(bridgeKey: string): VintedConnection | null {
  if (!bridgeKey || bridgeKey.length > 200) return null;
  const row = getDb()
    .prepare("SELECT * FROM vinted_connections WHERE bridge_key = ?")
    .get(bridgeKey) as unknown as ConnectionRow | undefined;
  return row ? mapConnection(row) : null;
}

/**
 * The Vinted section is always available, so a connection row (and its bookmark
 * key) is created the first time the settings page is opened.
 */
export function ensureVintedConnection(userId: number): VintedConnection {
  const existing = getVintedConnection(userId);
  if (existing) return existing;

  const timestamp = nowIso();
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO vinted_connections (user_id, bridge_key, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
    )
    .run(userId, `v1_${randomToken(24)}`, timestamp, timestamp);

  const created = getVintedConnection(userId);
  if (!created) throw new Error("Could not prepare the Vinted connection.");
  return created;
}

export function regenerateBridgeKey(userId: number): string | null {
  const key = `v1_${randomToken(24)}`;
  const result = getDb()
    .prepare("UPDATE vinted_connections SET bridge_key = ?, updated_at = ? WHERE user_id = ?")
    .run(key, nowIso(), userId);
  return Number(result.changes) > 0 ? key : null;
}

export function disconnectVinted(userId: number): void {
  transaction((db) => {
    db.prepare("DELETE FROM vinted_connections WHERE user_id = ?").run(userId);
    return null;
  });
}

export function saveVintedSnapshot(
  connectionId: number,
  payload: VintedPayload,
): VintedSnapshot {
  const row = getDb()
    .prepare("SELECT snapshot_json FROM vinted_connections WHERE id = ?")
    .get(connectionId) as { snapshot_json: string | null } | undefined;
  const previous = parseSnapshotJson(row?.snapshot_json ?? null);

  let added = 0;
  let removed = 0;
  const isUpdate = Boolean(previous && previous.items.length > 0);
  if (isUpdate && previous) {
    const before = new Set(previous.items.map((item) => item.id));
    const after = new Set(payload.items.map((item) => item.id));
    for (const id of after) if (!before.has(id)) added += 1;
    for (const id of before) if (!after.has(id)) removed += 1;
  }

  const snapshot: VintedSnapshot = {
    fetchedAt: nowIso(),
    origin: payload.origin,
    login: payload.vintedLogin,
    vintedUserId: payload.vintedUserId,
    items: payload.items,
  };
  const json = JSON.stringify(snapshot);
  getDb()
    .prepare(
      `UPDATE vinted_connections
       SET vinted_user_id = COALESCE(?, vinted_user_id),
           vinted_login = COALESCE(?, vinted_login),
           snapshot_json = ?,
           snapshot_fetched_at = ?,
           last_sync_at = ?,
           last_sync_kind = ?,
           last_sync_added = ?,
           last_sync_removed = ?,
           connected_at = COALESCE(connected_at, ?),
           updated_at = ?
       WHERE id = ?`,
    )
    .run(
      payload.vintedUserId,
      payload.vintedLogin,
      json,
      snapshot.fetchedAt,
      snapshot.fetchedAt,
      isUpdate ? "update" : "initial",
      added,
      removed,
      snapshot.fetchedAt,
      snapshot.fetchedAt,
      connectionId,
    );
  return snapshot;
}

export function listImportedSourceIds(wishlistId: number): Set<string> {
  const rows = getDb()
    .prepare(
      `SELECT source_id FROM items
       WHERE wishlist_id = ? AND source = ? AND source_id IS NOT NULL AND deleted_at IS NULL`,
    )
    .all(wishlistId, VINTED_SOURCE) as unknown as { source_id: string }[];
  return new Set(rows.map((row) => row.source_id));
}

export type VintedImportResult = {
  added: number;
  skipped: number;
  capped: number;
};

export function importVintedItems(
  wishlistId: number,
  items: VintedItem[],
): VintedImportResult {
  return transaction((db) => {
    const countRow = db
      .prepare(
        "SELECT COUNT(*) AS count FROM items WHERE wishlist_id = ? AND deleted_at IS NULL",
      )
      .get(wishlistId) as { count: number };
    const existing = db.prepare(
      "SELECT id, deleted_at FROM items WHERE wishlist_id = ? AND source = ? AND source_id = ?",
    );

    const timestamp = nowIso();
    let added = 0;
    let skipped = 0;
    let capped = 0;

    for (const item of items) {
      const sourceId = String(item.id);
      const row = existing.get(wishlistId, VINTED_SOURCE, sourceId) as
        | { id: number; deleted_at: string | null }
        | undefined;

      if (row && !row.deleted_at) {
        skipped += 1;
        continue;
      }
      if (Number(countRow.count) + added >= config.maxItemsPerWishlist) {
        capped += 1;
        continue;
      }

      const description =
        [item.brand, item.size, item.condition].filter(Boolean).join(" · ") || null;
      const priceCents = item.price == null ? null : Math.round(Number(item.price) * 100);

      if (row) {
        db.prepare(
          `UPDATE items SET
             title = ?, url = ?, description = ?, price_cents = ?, currency = ?,
             image_url = ?, domain = ?, in_stock = ?, deleted_at = NULL, updated_at = ?
           WHERE id = ?`,
        ).run(
          item.title,
          item.url,
          description,
          priceCents,
          item.currency,
          item.image,
          siteDomain(item.url),
          item.available ? 1 : 0,
          timestamp,
          row.id,
        );
      } else {
        db.prepare(
          `INSERT INTO items
            (wishlist_id, title, url, description, note, price_cents, currency, image_url,
             domain, in_stock, source, source_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          wishlistId,
          item.title,
          item.url,
          description,
          priceCents,
          item.currency,
          item.image,
          siteDomain(item.url),
          item.available ? 1 : 0,
          VINTED_SOURCE,
          sourceId,
          timestamp,
          timestamp,
        );
      }
      added += 1;
    }

    if (added > 0) {
      db.prepare("UPDATE wishlists SET updated_at = ? WHERE id = ?").run(timestamp, wishlistId);
    }

    return { added, skipped, capped };
  });
}

export function vintedFavouritesUrl(origin: string | null): string {
  const base = origin && httpsUrl(origin, 200, true) ? origin : "https://www.vinted.co.uk";
  return `${base.replace(/\/+$/, "")}/member/items/favourite_list`;
}

export function buildBookmarklet(bridgeKey: string, baseUrl: string): string {
  const source = `${baseUrl.replace(/\/+$/, "")}/api/vinted/script?k=${encodeURIComponent(bridgeKey)}`;
  return `javascript:(()=>{const s=document.createElement('script');s.src=${JSON.stringify(
    source,
  )}+'&t='+Date.now();document.head.appendChild(s)})()`;
}

export function isVintedSnapshotStale(fetchedAt: string | null): boolean {
  if (!fetchedAt) return false;
  const time = Date.parse(fetchedAt);
  if (Number.isNaN(time)) return false;
  return Date.now() - time > VINTED_STALE_MS;
}

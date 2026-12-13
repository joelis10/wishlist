import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "./env";
import { generateShareSlug, isShareSlug } from "./slugs";

type GlobalWithDb = typeof globalThis & { __wishlistDb?: DatabaseSync };

function migrate(db: DatabaseSync) {
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA synchronous = NORMAL;");
  db.exec("PRAGMA busy_timeout = 5000;");

  let version = Number(
    (db.prepare("PRAGMA user_version").get() as { user_version?: number })?.user_version || 0,
  );

  if (version < 1) {
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT NOT NULL,
          default_wishlist_id INTEGER,
          notify_enabled INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          token_hash TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

        CREATE TABLE IF NOT EXISTS wishlists (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          description TEXT,
          image_path TEXT,
          end_date TEXT,
          recurrence TEXT NOT NULL DEFAULT 'none'
            CHECK (recurrence IN ('none', 'weekly', 'monthly', 'yearly')),
          is_public INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS wishlists_owner ON wishlists(owner_id);
        CREATE INDEX IF NOT EXISTS wishlists_public ON wishlists(is_public, updated_at);

        CREATE TABLE IF NOT EXISTS wishlist_collaborators (
          wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL,
          PRIMARY KEY (wishlist_id, user_id)
        );
        CREATE INDEX IF NOT EXISTS collaborators_user ON wishlist_collaborators(user_id);

        CREATE TABLE IF NOT EXISTS items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          url TEXT,
          description TEXT,
          note TEXT,
          price_cents INTEGER,
          currency TEXT NOT NULL DEFAULT 'GBP',
          image_url TEXT,
          domain TEXT,
          claimed_at TEXT,
          claimed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          claimed_by_name TEXT,
          in_stock INTEGER,
          last_checked_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS items_wishlist ON items(wishlist_id, created_at);
        CREATE INDEX IF NOT EXISTS items_domain ON items(wishlist_id, domain);
        CREATE INDEX IF NOT EXISTS items_unclaimed ON items(claimed_at, last_checked_at);

        CREATE TABLE IF NOT EXISTS push_subscriptions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          endpoint TEXT NOT NULL UNIQUE,
          p256dh TEXT NOT NULL,
          auth TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS push_subscriptions_user ON push_subscriptions(user_id);

        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
      db.exec("PRAGMA user_version = 1;");
      db.exec("COMMIT");
      version = 1;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 2) {
    db.exec("BEGIN");
    try {
      const wishlistColumns = db.prepare("PRAGMA table_info(wishlists)").all() as unknown as {
        name: string;
      }[];
      if (!wishlistColumns.some((column) => column.name === "accent_color")) {
        db.exec("ALTER TABLE wishlists ADD COLUMN accent_color TEXT;");
      }

      const userColumns = db.prepare("PRAGMA table_info(users)").all() as unknown as {
        name: string;
      }[];
      if (!userColumns.some((column) => column.name === "preferred_currency")) {
        db.exec(
          "ALTER TABLE users ADD COLUMN preferred_currency TEXT NOT NULL DEFAULT 'GBP';",
        );
      }

      db.exec("PRAGMA user_version = 2;");
      db.exec("COMMIT");
      version = 2;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 3) {
    db.exec("BEGIN");
    try {
      const userColumns = db.prepare("PRAGMA table_info(users)").all() as unknown as {
        name: string;
      }[];
      if (!userColumns.some((column) => column.name === "theme")) {
        db.exec("ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'system';");
      }
      db.exec("PRAGMA user_version = 3;");
      db.exec("COMMIT");
      version = 3;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 4) {
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS wishlist_shares (
          wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          permission TEXT NOT NULL DEFAULT 'view'
            CHECK (permission IN ('view', 'edit')),
          created_at TEXT NOT NULL,
          PRIMARY KEY (wishlist_id, user_id)
        );
        CREATE INDEX IF NOT EXISTS wishlist_shares_user ON wishlist_shares(user_id);

        CREATE TABLE IF NOT EXISTS wishlist_saves (
          wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at TEXT NOT NULL,
          PRIMARY KEY (wishlist_id, user_id)
        );
        CREATE INDEX IF NOT EXISTS wishlist_saves_user ON wishlist_saves(user_id);
      `);

      const wishlistColumns = db.prepare("PRAGMA table_info(wishlists)").all() as unknown as {
        name: string;
      }[];
      if (!wishlistColumns.some((column) => column.name === "share_slug")) {
        db.exec("ALTER TABLE wishlists ADD COLUMN share_slug TEXT;");
      }

      const rows = db.prepare("SELECT id, share_slug FROM wishlists").all() as unknown as {
        id: number;
        share_slug: string | null;
      }[];
      const used = new Set(
        rows
          .map((row) => row.share_slug)
          .filter((value): value is string => isShareSlug(value)),
      );
      for (const row of rows) {
        let slug = isShareSlug(row.share_slug) ? row.share_slug : generateShareSlug();
        while (used.has(slug)) slug = generateShareSlug();
        used.add(slug);
        if (slug !== row.share_slug) {
          db.prepare("UPDATE wishlists SET share_slug = ? WHERE id = ?").run(slug, row.id);
        }
      }
      db.exec(
        "CREATE UNIQUE INDEX IF NOT EXISTS wishlists_share_slug ON wishlists(share_slug);",
      );

      db.exec(`
        INSERT OR IGNORE INTO wishlist_shares (wishlist_id, user_id, permission, created_at)
        SELECT wishlist_id, user_id, 'edit', created_at FROM wishlist_collaborators;
      `);

      db.exec("PRAGMA user_version = 4;");
      db.exec("COMMIT");
      version = 4;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 5) {
    db.exec("BEGIN");
    try {
      const itemColumns = db.prepare("PRAGMA table_info(items)").all() as unknown as {
        name: string;
      }[];
      if (!itemColumns.some((column) => column.name === "deleted_at")) {
        db.exec("ALTER TABLE items ADD COLUMN deleted_at TEXT;");
      }
      db.exec(
        "CREATE INDEX IF NOT EXISTS items_deleted ON items(wishlist_id, deleted_at);",
      );
      db.exec("PRAGMA user_version = 5;");
      db.exec("COMMIT");
      version = 5;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 6) {
    db.exec("BEGIN");
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS vinted_connections (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
          vinted_user_id INTEGER,
          vinted_login TEXT,
          bridge_key TEXT NOT NULL,
          connected_at TEXT,
          last_sync_at TEXT,
          snapshot_json TEXT,
          snapshot_fetched_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS vinted_connections_key ON vinted_connections(bridge_key);

        CREATE TABLE IF NOT EXISTS vinted_import_sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          token TEXT NOT NULL UNIQUE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
          status TEXT NOT NULL DEFAULT 'pending'
            CHECK (status IN ('pending', 'ready', 'consumed')),
          item_count INTEGER NOT NULL DEFAULT 0,
          snapshot_json TEXT,
          created_at TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          ready_at TEXT,
          consumed_at TEXT
        );
        CREATE INDEX IF NOT EXISTS vinted_import_sessions_user
          ON vinted_import_sessions(user_id, created_at);
      `);

      const itemColumns = db.prepare("PRAGMA table_info(items)").all() as unknown as {
        name: string;
      }[];
      if (!itemColumns.some((column) => column.name === "source")) {
        db.exec("ALTER TABLE items ADD COLUMN source TEXT;");
      }
      if (!itemColumns.some((column) => column.name === "source_id")) {
        db.exec("ALTER TABLE items ADD COLUMN source_id TEXT;");
      }
      db.exec(
        `CREATE UNIQUE INDEX IF NOT EXISTS items_source
           ON items(wishlist_id, source, source_id)
           WHERE source IS NOT NULL AND source_id IS NOT NULL;`,
      );

      db.exec("PRAGMA user_version = 6;");
      db.exec("COMMIT");
      version = 6;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 7) {
    db.exec("BEGIN");
    try {
      // The picker now reads the account snapshot directly, so per-wishlist
      // import sessions are no longer needed.
      db.exec("DROP TABLE IF EXISTS vinted_import_sessions;");
      db.exec("PRAGMA user_version = 7;");
      db.exec("COMMIT");
      version = 7;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  if (version < 8) {
    db.exec("BEGIN");
    try {
      const columns = db.prepare("PRAGMA table_info(vinted_connections)").all() as unknown as {
        name: string;
      }[];
      const addColumn = (name: string, statement: string) => {
        if (!columns.some((column) => column.name === name)) db.exec(statement);
      };
      addColumn(
        "last_sync_kind",
        "ALTER TABLE vinted_connections ADD COLUMN last_sync_kind TEXT;",
      );
      addColumn(
        "last_sync_added",
        "ALTER TABLE vinted_connections ADD COLUMN last_sync_added INTEGER;",
      );
      addColumn(
        "last_sync_removed",
        "ALTER TABLE vinted_connections ADD COLUMN last_sync_removed INTEGER;",
      );

      db.exec("PRAGMA user_version = 8;");
      db.exec("COMMIT");
      version = 8;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}

export function getDb(): DatabaseSync {
  const g = globalThis as GlobalWithDb;
  if (g.__wishlistDb) return g.__wishlistDb;

  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(path.join(config.dataDir, "uploads"), { recursive: true });

  const db = new DatabaseSync(path.join(config.dataDir, "wishlist.db"));
  migrate(db);
  g.__wishlistDb = db;
  return db;
}

export function transaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .run(key, value);
}

# Backlog

## Back up the database before migrating

When the app starts, `migrate()` in `src/lib/db.ts` applies any pending schema versions in place. Most migrations add tables or columns, but a malformed or interrupted migration could still leave the live SQLite file in a bad state.

Add an automatic backup step in `getDb()` / `migrate()`:

- Before the first migration that runs on this start, copy `data/wishlist.db` to `data/backups/wishlist-<schema-from>-to-<schema-to>-<timestamp>.db`.
- Use SQLite's backup API or `VACUUM INTO` rather than a raw file copy, so the WAL is included and the snapshot is consistent.
- Skip the copy when there is nothing to migrate.
- Keep the last N backups (for example 5) and log the path.
- Never fail startup if the backup fails; log a clear warning instead.

This matters most for self-hosted updates, where the release image runs the migration automatically on first boot.

## Zero-setup Vinted connection

The bookmarklet works on mobile, but the user has to edit a bookmark once per browser. A small companion extension would remove that:

- Firefox for Android installs extensions from addons.mozilla.org, so one tap could add a real "Send to Wishlist" button.
- Desktop Chromium/Firefox could use the same code.
- The extension would read favourites from the active Vinted tab and post to the existing bridge endpoint, so no server changes are needed.

Keep the bookmarklet as the fallback for Chrome on Android and Safari on iOS.


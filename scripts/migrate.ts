// Applies ./migrations/*.sql in name order; never on app startup, because the standby database is read-only
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { createPool } from "../src/db/pool.ts";
import { isReadOnlyError } from "../src/db/errors.ts";

const MIGRATIONS_DIR = fileURLToPath(new URL("../migrations", import.meta.url));
const ADVISORY_LOCK_ID = 4_242_001; // stops two migrate tasks running at once

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");
  const pool = createPool(process.env.DATABASE_URL, {
    max: 1,
    statement_timeout: 0,
    query_timeout: 0,
  });
  const client = await pool.connect();

  try {
    await client.query("SELECT pg_advisory_lock($1)", [ADVISORY_LOCK_ID]);
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      const sql = await readFile(join(MIGRATIONS_DIR, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("COMMIT");
        console.log(`applied ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
    console.log(`migrations complete (${files.length} files)`);
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_ID]).catch(() => {});
    client.release();
    await pool.end();
  }
}

main().catch((err: unknown) => {
  if (isReadOnlyError(err)) {
    console.error("This database is a read-only replica. Run migrations in the primary region.");
  } else {
    console.error("migration failed:", err instanceof Error ? err.message : err);
  }
  process.exit(1);
});

import type { FastifyInstance } from "fastify";
import type { Database } from "../../db/pool.ts";

const PROBE_TIMEOUT_MS = 2_000;

export type DbState = "ok" | "read_only" | "down";

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("probe timed out")), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// A promoted primary reports ok; a replica reports read_only
export async function probeDatabase(pool: Database): Promise<DbState> {
  try {
    const { rows } = await withTimeout(
      pool.query<{ in_recovery: boolean; read_only: string }>(
        "SELECT pg_is_in_recovery() AS in_recovery, current_setting('transaction_read_only') AS read_only",
      ),
      PROBE_TIMEOUT_MS,
    );
    const row = rows[0];
    return row && (row.in_recovery || row.read_only === "on") ? "read_only" : "ok";
  } catch {
    return "down";
  }
}

export default async function healthRoutes(app: FastifyInstance, { pool }: { pool: Database }) {
  // Shallow on purpose: the load balancer polls it, so a database failover never drains healthy tasks
  app.get("/health", { logLevel: "warn", config: { regionInBody: false } }, async () => ({
    status: "ok",
    region: app.region,
  }));

  // For the web app's status pill only; never point a load balancer here
  app.get("/health/deep", { logLevel: "warn" }, async () => ({ db: await probeDatabase(pool) }));
}

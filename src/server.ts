import { loadConfig } from "./config.ts";
import { createPool } from "./db/pool.ts";
import { buildApp } from "./app.ts";

// Inside ECS's default 30s stopTimeout, so we exit on our own terms instead of being SIGKILLed
const SHUTDOWN_TIMEOUT_MS = 25_000;

const config = loadConfig();
const pool = createPool(config.databaseUrl);
const app = await buildApp({ config, pool });

let shuttingDown = false;

// Stop accepting connections, finish in-flight requests, close the pool, exit 0
async function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, "shutting down");

  const force = setTimeout(() => {
    app.log.error("in-flight requests did not finish in time, exiting");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  force.unref();

  try {
    await app.close();
    app.log.info("shutdown complete");
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "shutdown failed");
    process.exit(1);
  }
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

try {
  await app.listen({ host: config.host, port: config.port });
} catch (err) {
  app.log.error({ err }, "failed to start");
  process.exit(1);
}

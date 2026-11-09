import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import Fastify, { type FastifyServerOptions } from "fastify";
import type { Config } from "./config.ts";
import type { Database } from "./db/pool.ts";
import validation from "./plugins/validation.ts";
import region from "./plugins/region.ts";
import errors from "./plugins/errors.ts";
import spa from "./plugins/spa.ts";
import healthRoutes from "./modules/health/health.routes.ts";
import ratesRoutes from "./modules/rates/rates.routes.ts";
import transfersRoutes from "./modules/transfers/transfers.routes.ts";
import { createTransfersRepository } from "./modules/transfers/transfers.repository.ts";
import { createTransfersService } from "./modules/transfers/transfers.service.ts";

const DEFAULT_PUBLIC_DIR = fileURLToPath(new URL("../public", import.meta.url));

// Every log line carries the region, so logs from both regions can share one sink
export const loggerOptions = (regionName: string) => ({
  level: "info",
  base: { service: "bridge", region: regionName, hostname: hostname(), pid: process.pid },
});

interface BuildOptions {
  config: Pick<Config, "region">;
  pool: Database;
  publicDir?: string;
  logger?: FastifyServerOptions["logger"];
}

// Builds without listening, so tests can use app.inject()
export async function buildApp({
  config,
  pool,
  publicDir = DEFAULT_PUBLIC_DIR,
  logger,
}: BuildOptions) {
  const app = Fastify({
    logger: logger ?? loggerOptions(config.region),
    trustProxy: true,
    return503OnClosing: true,
  });

  // Without this listener an idle client error during failover would crash the process
  pool.on?.("error", (err) => app.log.warn({ err }, "idle database client error"));

  await app.register(validation);
  await app.register(region, { region: config.region });
  await app.register(errors);

  const service = createTransfersService({
    repository: createTransfersRepository(pool),
    region: config.region,
  });

  await app.register(healthRoutes, { pool });
  await app.register(ratesRoutes);
  await app.register(transfersRoutes, { service });
  await app.register(spa, { root: publicDir });

  // Runs after in-flight requests finish during app.close()
  app.addHook("onClose", async () => {
    await pool.end();
    app.log.info("database pool closed");
  });

  return app;
}

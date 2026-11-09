import fp from "fastify-plugin";
import type { FastifyInstance } from "fastify";

export const REGION_HEADER = "X-Served-By-Region";

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value) && !Buffer.isBuffer(value);

// Every response names its region: always in a header, and in JSON bodies as served_by_region
async function region(app: FastifyInstance, { region }: { region: string }) {
  app.decorate("region", region);

  app.addHook("onRequest", async (_request, reply) => {
    reply.header(REGION_HEADER, region);
  });

  // API responses are never cached: a stale region would look like a failover to the web app
  app.addHook("preSerialization", async (_request, reply, payload) => {
    reply.header("Cache-Control", "no-store");
    if (!isPlainObject(payload)) return payload;
    if (reply.routeOptions.config?.regionInBody === false) return payload;
    return { ...payload, served_by_region: region };
  });
}

export default fp(region, { name: "region" });

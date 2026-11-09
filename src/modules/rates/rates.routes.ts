import type { FastifyInstance } from "fastify";
import { ratesSnapshot } from "../../lib/pricing.ts";

// One fetch lets the web app quote live on a slow connection, without a request per keystroke
export default async function ratesRoutes(app: FastifyInstance) {
  app.get("/rates", async () => ratesSnapshot());
}

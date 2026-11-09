import { existsSync } from "node:fs";
import { join } from "node:path";
import fp from "fastify-plugin";
import fastifyStatic from "@fastify/static";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { notFound } from "../lib/http-error.ts";

const ONE_YEAR_SECONDS = 31_536_000;

const wantsHtml = (request: FastifyRequest) =>
  request.method === "GET" && (request.headers.accept ?? "").includes("text/html");

// Serves the built web app: hashed assets cached forever, index.html never, SPA routes fall back to it
async function spa(app: FastifyInstance, { root }: { root: string }) {
  const enabled = existsSync(join(root, "index.html"));

  if (enabled) {
    await app.register(fastifyStatic, {
      root,
      wildcard: false,
      preCompressed: true,
      cacheControl: false,
      setHeaders(reply, filePath) {
        const immutable = filePath.startsWith(join(root, "assets"));
        reply.header(
          "Cache-Control",
          immutable ? `public, max-age=${ONE_YEAR_SECONDS}, immutable` : "no-cache",
        );
      },
    });
  } else {
    app.log.warn({ root }, "no web build found, serving the API only");
  }

  app.setNotFoundHandler(async (request, reply) => {
    if (enabled && wantsHtml(request)) {
      reply.header("Cache-Control", "no-cache");
      return reply.sendFile("index.html");
    }
    throw notFound("not_found", `No route for ${request.method} ${request.url}`);
  });
}

export default fp(spa, { name: "spa" });

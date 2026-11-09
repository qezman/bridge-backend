import type { FastifyInstance } from "fastify";
import type { CreateTransferInput } from "../../types/transfer.ts";
import { createTransferBody, listTransfersQuery } from "./transfers.schemas.ts";
import { REPLAY_HEADER, requireIdempotencyKey } from "./idempotency.ts";
import type { TransfersService } from "./transfers.service.ts";

export default async function transfersRoutes(
  app: FastifyInstance,
  { service }: { service: TransfersService },
) {
  app.decorateRequest("idempotencyKey", "");

  app.post<{ Body: CreateTransferInput }>(
    "/transfers",
    { schema: { body: createTransferBody }, preValidation: requireIdempotencyKey },
    async (request, reply) => {
      const { transfer, replayed } = await service.create({
        idempotencyKey: request.idempotencyKey,
        input: request.body,
      });
      if (replayed) reply.header(REPLAY_HEADER, "true");
      return reply.code(replayed ? 200 : 201).send(transfer);
    },
  );

  app.get<{ Params: { id: string } }>("/transfers/:id", async (request) =>
    service.get(request.params.id),
  );

  app.get<{ Querystring: { limit: number } }>(
    "/transfers",
    { schema: { querystring: listTransfersQuery } },
    async (request) => ({ transfers: await service.listRecent(request.query.limit) }),
  );
}

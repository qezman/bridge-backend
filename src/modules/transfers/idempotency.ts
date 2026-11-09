import type { FastifyRequest } from "fastify";
import { badRequest } from "../../lib/http-error.ts";
import { isUuid } from "../../lib/uuid.ts";

export const IDEMPOTENCY_HEADER = "idempotency-key";
export const REPLAY_HEADER = "Idempotent-Replay";

// preValidation hook, so a missing key is reported before any body errors
export async function requireIdempotencyKey(request: FastifyRequest) {
  const key = request.headers[IDEMPOTENCY_HEADER];
  if (!key) {
    throw badRequest(
      "idempotency_key_required",
      "Send an Idempotency-Key header containing a UUID.",
    );
  }
  if (!isUuid(key)) {
    throw badRequest("idempotency_key_invalid", "Idempotency-Key must be a UUID.");
  }
  request.idempotencyKey = key.toLowerCase();
}

import fp from "fastify-plugin";
import type { FastifyError, FastifyInstance } from "fastify";
import { HttpError, serviceUnavailable } from "../lib/http-error.ts";
import { isReadOnlyError, isUnavailableError } from "../db/errors.ts";

// Maps anything thrown in a route to { error: { code, message, details? } }
export function toHttpError(err: FastifyError | Error): HttpError {
  if (err instanceof HttpError) return err;

  if ("validation" in err && err.validation) {
    const context = err.validationContext;
    const details = err.validation.map((issue) => ({
      field: issue.instancePath || String(issue.params?.missingProperty ?? context ?? ""),
      message: issue.message,
    }));
    return new HttpError(400, "validation_failed", err.message, { details });
  }

  // Standby replica: report the read-only write once and let the client decide when to retry
  if (isReadOnlyError(err)) {
    return serviceUnavailable(
      "read_only_mode",
      "This region is temporarily read only. Reads still work.",
      30,
    );
  }

  if (isUnavailableError(err)) {
    return serviceUnavailable("database_unavailable", "The database is unreachable.", 5);
  }

  // Fastify's own client errors: malformed JSON, wrong content type
  const statusCode = "statusCode" in err ? err.statusCode : undefined;
  if (statusCode && statusCode >= 400 && statusCode < 500) {
    return new HttpError(statusCode, "bad_request", err.message);
  }

  return new HttpError(500, "internal_error", "Something went wrong on our side.");
}

async function errors(app: FastifyInstance) {
  app.setErrorHandler((err: FastifyError, request, reply) => {
    const httpError = toHttpError(err);
    const { statusCode } = httpError;
    const level = statusCode === 503 ? "warn" : statusCode >= 500 ? "error" : "info";
    request.log[level]({ err, code: httpError.code }, "request failed");

    if (httpError.headers) reply.headers(httpError.headers);
    return reply.code(statusCode).send({
      error: {
        code: httpError.code,
        message: httpError.message,
        ...(httpError.details !== undefined && { details: httpError.details }),
      },
    });
  });
}

export default fp(errors, { name: "errors" });

import fp from "fastify-plugin";
import { Ajv, type AnySchema, type Options } from "ajv";
import type { FastifyInstance } from "fastify";

const createAjv = (options: Options) => new Ajv({ allErrors: true, useDefaults: true, ...options });

// Bodies are strict ("100" is a client bug, not a number); query strings and params are coerced
async function validation(app: FastifyInstance) {
  const strict = createAjv({ coerceTypes: false, removeAdditional: false });
  const lenient = createAjv({ coerceTypes: true, removeAdditional: false });

  app.setValidatorCompiler(({ schema, httpPart }) =>
    (httpPart === "body" ? strict : lenient).compile(schema as AnySchema),
  );
}

export default fp(validation, { name: "validation" });

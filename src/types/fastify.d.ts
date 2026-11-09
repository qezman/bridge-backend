import "fastify";

declare module "fastify" {
  interface FastifyInstance {
    region: string;
  }

  interface FastifyRequest {
    idempotencyKey: string;
  }

  interface FastifyContextConfig {
    regionInBody?: boolean;
  }
}

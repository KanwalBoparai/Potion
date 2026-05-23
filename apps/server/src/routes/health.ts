import type { FastifyInstance } from "fastify";

export default async function healthRoutes(app: FastifyInstance) {
  app.get("/", async (req, reply) => {
    const dbOk = await app.prisma
      .$queryRaw`SELECT 1`
      .then(() => true)
      .catch(() => false);

    const redisOk = await app.redis
      .ping()
      .then((r) => r === "PONG")
      .catch(() => false);

    const status = dbOk && redisOk ? "ok" : "degraded";

    return reply.code(status === "ok" ? 200 : 503).send({
      status,
      timestamp: new Date().toISOString(),
      services: {
        database: dbOk ? "ok" : "error",
        redis: redisOk ? "ok" : "error",
      },
    });
  });
}

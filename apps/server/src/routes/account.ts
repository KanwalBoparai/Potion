import type { FastifyInstance } from "fastify";

/**
 * Account / GDPR routes.
 *
 * Both routes are protected by auth. Account deletion is irreversible.
 * Data export returns a JSON dump of everything we hold on the user.
 */
export default async function accountRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // GET /account/export — GDPR Article 20 portability
  app.get(
    "/export",
    {
      ...auth,
      config: { rateLimit: { max: 3, timeWindow: "1 hour" } },
    },
    async (req, reply) => {
      const { userId } = req.user;

      const user = await app.prisma.user.findUnique({
        where: { id: userId },
        include: {
          profile: { include: { interests: { include: { interest: true } } } },
          photos: true,
          swipesGiven: true,
          swipesReceived: { select: { id: true, createdAt: true, action: true } },
          matchesAsUser1: { include: { messages: true } },
          matchesAsUser2: { include: { messages: true } },
          messagesSent: true,
          checkIns: { include: { venue: true } },
          notifications: true,
          blocksMade: true,
          reportsMade: true,
        },
      });

      if (!user) return reply.code(404).send({ error: "User not found" });

      reply
        .header("content-type", "application/json")
        .header(
          "content-disposition",
          `attachment; filename="potion-export-${userId}-${Date.now()}.json"`
        );

      return reply.send({
        exportedAt: new Date().toISOString(),
        format: "potion-export-v1",
        data: user,
      });
    }
  );

  // DELETE /account — cascade-delete everything
  app.delete(
    "/",
    {
      ...auth,
      config: { rateLimit: { max: 3, timeWindow: "1 hour" } },
    },
    async (req, reply) => {
      const { userId } = req.user;

      // Prisma cascade rules in the schema handle: profile, photos, swipes,
      // matches, messages, check-ins, notifications, refresh tokens, blocks,
      // reports, daily usage. So one user delete fans out cleanly.
      await app.prisma.user.delete({ where: { id: userId } });

      // TODO: queue background job to scrub S3 photos by userId prefix.
      // (Just deleting DB rows leaves the binaries orphaned in S3.)
      app.log.info({ userId }, "user account deleted via GDPR endpoint");

      return reply.send({ data: { deleted: true } });
    }
  );
}

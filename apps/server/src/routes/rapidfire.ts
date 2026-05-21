import type { FastifyInstance } from "fastify";

export default async function rapidFireRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // GET /rapid-fire/:sessionId — fetch session state (used on screen load)
  app.get("/:sessionId", auth, async (req, reply) => {
    const { userId } = req.user;
    const { sessionId } = req.params as { sessionId: string };

    const session = await app.prisma.rapidFireSession.findUnique({
      where: { id: sessionId },
      include: {
        match: true,
        questions: { orderBy: { order: "asc" } },
        answers: true,
      },
    });

    if (!session) return reply.notFound("Session not found");

    const { user1Id, user2Id } = session.match;
    if (userId !== user1Id && userId !== user2Id) {
      return reply.forbidden("Not a participant in this session");
    }

    return { data: session };
  });
}

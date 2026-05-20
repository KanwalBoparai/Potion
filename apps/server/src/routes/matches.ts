import type { FastifyInstance } from "fastify";

export default async function matchRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // GET /matches — list all matches for the current user
  app.get("/", auth, async (req) => {
    const { userId } = req.user;

    const matches = await app.prisma.match.findMany({
      where: {
        OR: [{ user1Id: userId }, { user2Id: userId }],
        status: { notIn: ["EXPIRED"] },
      },
      include: {
        user1: {
          select: {
            id: true,
            profile: { select: { name: true, birthdate: true } },
            photos: { orderBy: { order: "asc" }, take: 1 },
          },
        },
        user2: {
          select: {
            id: true,
            profile: { select: { name: true, birthdate: true } },
            photos: { orderBy: { order: "asc" }, take: 1 },
          },
        },
        rapidFireSession: {
          select: { id: true, status: true },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { text: true, createdAt: true, senderId: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Shape response — expose the "other" user from each match
    const shaped = matches.map((m) => {
      const other = m.user1Id === userId ? m.user2 : m.user1;
      const age = computeAge(other.profile!.birthdate);
      return {
        matchId: m.id,
        status: m.status,
        chatUnlockedAt: m.chatUnlockedAt,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        other: {
          id: other.id,
          name: other.profile!.name,
          age,
          photoUrl: other.photos[0]?.url ?? null,
        },
        rapidFire: m.rapidFireSession
          ? { id: m.rapidFireSession.id, status: m.rapidFireSession.status }
          : null,
        lastMessage: m.messages[0] ?? null,
      };
    });

    return { data: shaped };
  });

  // GET /matches/:matchId — single match detail
  app.get("/:matchId", auth, async (req, reply) => {
    const { userId } = req.user;
    const { matchId } = req.params as { matchId: string };

    const match = await app.prisma.match.findFirst({
      where: {
        id: matchId,
        OR: [{ user1Id: userId }, { user2Id: userId }],
      },
      include: {
        user1: {
          select: {
            id: true,
            profile: { include: { interests: { include: { interest: true } } } },
            photos: { orderBy: { order: "asc" } },
          },
        },
        user2: {
          select: {
            id: true,
            profile: { include: { interests: { include: { interest: true } } } },
            photos: { orderBy: { order: "asc" } },
          },
        },
        rapidFireSession: {
          include: {
            questions: { orderBy: { order: "asc" } },
            answers: true,
          },
        },
      },
    });

    if (!match) return reply.notFound("Match not found");

    const other = match.user1Id === userId ? match.user2 : match.user1;
    return { data: { match, other } };
  });
}

function computeAge(birthdate: Date): number {
  const today = new Date();
  let age = today.getFullYear() - birthdate.getFullYear();
  const m = today.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthdate.getDate())) age--;
  return age;
}

import type { FastifyInstance } from "fastify";

export default async function chatRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // GET /chat — list all unlocked chats with last message + unread count
  app.get("/", auth, async (req) => {
    const { userId } = req.user;

    const matches = await app.prisma.match.findMany({
      where: {
        status: "CHAT_UNLOCKED",
        OR: [{ user1Id: userId }, { user2Id: userId }],
      },
      include: {
        user1: {
          select: {
            id: true,
            profile: { select: { name: true } },
            photos: { where: { order: 0 }, take: 1, select: { url: true } },
          },
        },
        user2: {
          select: {
            id: true,
            profile: { select: { name: true } },
            photos: { where: { order: 0 }, take: 1, select: { url: true } },
          },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            id: true,
            text: true,
            senderId: true,
            readAt: true,
            createdAt: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    // Count unread per match
    const unreadCounts = await Promise.all(
      matches.map((m) =>
        app.prisma.message.count({
          where: {
            matchId: m.id,
            senderId: { not: userId },
            readAt: null,
          },
        })
      )
    );

    const shaped = matches.map((m, i) => {
      const other = m.user1Id === userId ? m.user2 : m.user1;
      return {
        matchId: m.id,
        other: {
          id: other.id,
          name: other.profile?.name ?? "Unknown",
          photoUrl: other.photos[0]?.url ?? null,
        },
        lastMessage: m.messages[0] ?? null,
        unreadCount: unreadCounts[i],
        updatedAt: m.updatedAt,
      };
    });

    return { data: shaped };
  });

  // GET /chat/:matchId/messages?before=<messageId>&limit=50
  app.get("/:matchId/messages", auth, async (req, reply) => {
    const { userId } = req.user;
    const { matchId } = req.params as { matchId: string };
    const { before, limit = "50" } = req.query as {
      before?: string;
      limit?: string;
    };

    // Verify participant
    const match = await app.prisma.match.findFirst({
      where: {
        id: matchId,
        OR: [{ user1Id: userId }, { user2Id: userId }],
        status: "CHAT_UNLOCKED",
      },
    });
    if (!match) return reply.notFound("Chat not found");

    const messages = await app.prisma.message.findMany({
      where: {
        matchId,
        ...(before ? { id: { lt: before } } : {}),
        type: "TEXT",
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(parseInt(limit), 100),
      select: {
        id: true,
        senderId: true,
        text: true,
        readAt: true,
        createdAt: true,
      },
    });

    return { data: messages.reverse(), hasMore: messages.length === parseInt(limit) };
  });
}

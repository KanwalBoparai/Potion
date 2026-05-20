import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { PremiumTier } from "@prisma/client";
import { orderMatchPair, checkDailyLimit, getOrCreateDailyUsage } from "../utils/db";
import { enqueueRapidFireGeneration } from "../jobs/rapidfire.job";
import { REDIS_KEYS } from "../utils/redis-keys";
import { RAPID_FIRE } from "@potion/shared";

const swipeBody = z.object({
  targetId: z.string().min(1),
  action: z.enum(["LIKE", "PASS"]),
});

export default async function swipeRoutes(app: FastifyInstance) {
  app.post("/", { onRequest: [app.authenticate] }, async (req, reply) => {
    const parsed = swipeBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { userId } = req.user;
    const { targetId, action } = parsed.data;

    if (userId === targetId) return reply.badRequest("Cannot swipe on yourself");

    // Verify target exists and is active
    const target = await app.prisma.user.findUnique({
      where: { id: targetId, isActive: true, isBanned: false },
      select: { id: true, premiumTier: true },
    });
    if (!target) return reply.notFound("User not found");

    // Check for duplicate swipe
    const existing = await app.prisma.swipe.findUnique({
      where: { swiperId_swipedId: { swiperId: userId, swipedId: targetId } },
    });
    if (existing) return reply.conflict("Already swiped on this user");

    // Free-tier daily match limit (only counts LIKEs)
    const me = await app.prisma.user.findUnique({
      where: { id: userId },
      select: { premiumTier: true },
    });

    if (action === "LIKE" && me?.premiumTier === PremiumTier.FREE) {
      const { allowed, current, limit } = await checkDailyLimit(app.prisma, userId, "matchCount");
      if (!allowed) {
        return reply.code(429).send({
          message: `Daily like limit reached (${limit}/day). Upgrade to Potion Plus for unlimited likes.`,
          current,
          limit,
        });
      }
    }

    // Record the swipe
    await app.prisma.swipe.create({
      data: { swiperId: userId, swipedId: targetId, action },
    });

    // Increment daily usage
    if (action === "LIKE") {
      await app.prisma.dailyUsage.upsert({
        where: { userId_date: { userId, date: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
        create: { userId, date: new Date(new Date().setUTCHours(0, 0, 0, 0)), matchCount: 1 },
        update: { matchCount: { increment: 1 } },
      });
    }

    if (action === "PASS") {
      return { data: { match: null } };
    }

    // Check for mutual like
    const theirLike = await app.prisma.swipe.findUnique({
      where: {
        swiperId_swipedId: { swiperId: targetId, swipedId: userId },
      },
    });

    if (!theirLike || theirLike.action !== "LIKE") {
      return { data: { match: null } };
    }

    // ── Mutual like — create match ────────────────────────────────────────────
    const { user1Id, user2Id } = orderMatchPair(userId, targetId);

    // Guard against race condition (two simultaneous swipes)
    const existingMatch = await app.prisma.match.findUnique({
      where: { user1Id_user2Id: { user1Id, user2Id } },
    });
    if (existingMatch) {
      return { data: { match: existingMatch } };
    }

    const expiresAt = new Date(Date.now() + RAPID_FIRE.TIMER_SECONDS * 1000 * 100); // generous window

    const match = await app.prisma.match.create({
      data: {
        user1Id,
        user2Id,
        status: "PENDING_RAPIDFIRE",
        rapidFireSession: {
          create: {
            status: "WAITING",
            expiresAt,
          },
        },
      },
      include: { rapidFireSession: true },
    });

    // Enqueue Claude question generation (Phase 3 fills this worker out)
    await enqueueRapidFireGeneration({
      matchId: match.id,
      user1Id,
      user2Id,
    });

    // Notify both users via Socket.io if online
    const [socket1, socket2] = await Promise.all([
      app.redis.get(REDIS_KEYS.userSocket(user1Id)),
      app.redis.get(REDIS_KEYS.userSocket(user2Id)),
    ]);

    const matchPayload = {
      matchId: match.id,
      rapidFireSessionId: match.rapidFireSession!.id,
    };

    if (socket1) app.io.to(socket1).emit("match:new", matchPayload);
    if (socket2) app.io.to(socket2).emit("match:new", matchPayload);

    return reply.code(201).send({ data: { match } });
  });
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";

const blockBody = z.object({ userId: z.string().cuid() });

const reportBody = z.object({
  userId: z.string().cuid(),
  reason: z.enum([
    "HARASSMENT",
    "INAPPROPRIATE_PHOTOS",
    "SPAM",
    "FAKE_PROFILE",
    "UNDERAGE",
    "OTHER",
  ]),
  details: z.string().max(1000).optional(),
});

export default async function safetyRoutes(app: FastifyInstance) {
  const auth = { onRequest: [app.authenticate] };

  // ── BLOCKS ───────────────────────────────────────────────────────────────

  // POST /safety/block — block a user (mutual hide)
  app.post(
    "/block",
    {
      ...auth,
      config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
    },
    async (req, reply) => {
      const parsed = blockBody.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "Invalid body", issues: parsed.error.issues });
      }
      const { userId: blockedId } = parsed.data;
      const { userId: blockerId } = req.user;

      if (blockerId === blockedId) {
        return reply.code(400).send({ error: "Cannot block yourself" });
      }

      await app.prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        update: {},
        create: { blockerId, blockedId },
      });

      // Tear down any existing match between the two by marking REJECTED.
      // The chat & swipe rows stay (we may need them for moderation), but
      // both sides drop out of each other's match list.
      await app.prisma.match.updateMany({
        where: {
          OR: [
            { user1Id: blockerId, user2Id: blockedId },
            { user1Id: blockedId, user2Id: blockerId },
          ],
          status: { not: "REJECTED" },
        },
        data: { status: "REJECTED" },
      });

      return reply.send({ data: { blocked: true } });
    }
  );

  // DELETE /safety/block/:userId — unblock
  app.delete("/block/:userId", auth, async (req, reply) => {
    const { userId: blockedId } = req.params as { userId: string };
    const { userId: blockerId } = req.user;

    await app.prisma.block.deleteMany({ where: { blockerId, blockedId } });
    return reply.send({ data: { blocked: false } });
  });

  // GET /safety/blocks — list everyone I've blocked
  app.get("/blocks", auth, async (req, reply) => {
    const { userId } = req.user;
    const blocks = await app.prisma.block.findMany({
      where: { blockerId: userId },
      include: {
        blocked: {
          select: { id: true, profile: { select: { name: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return reply.send({
      data: blocks.map((b: typeof blocks[number]) => ({
        userId: b.blockedId,
        name: b.blocked.profile?.name ?? "—",
        blockedAt: b.createdAt,
      })),
    });
  });

  // ── REPORTS ──────────────────────────────────────────────────────────────

  // POST /safety/report — report a user
  app.post(
    "/report",
    {
      ...auth,
      config: { rateLimit: { max: 10, timeWindow: "1 hour" } },
    },
    async (req, reply) => {
      const parsed = reportBody.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: "Invalid body", issues: parsed.error.issues });
      }
      const { userId: reportedId, reason, details } = parsed.data;
      const { userId: reporterId } = req.user;

      if (reporterId === reportedId) {
        return reply.code(400).send({ error: "Cannot report yourself" });
      }

      const report = await app.prisma.report.create({
        data: { reporterId, reportedId, reason, details },
      });

      // Auto-ban heuristic: 3+ open reports against the same user in 24h
      // triggers a soft-ban pending moderator review.
      const recentOpenReports = await app.prisma.report.count({
        where: {
          reportedId,
          status: "OPEN",
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });

      if (recentOpenReports >= 3) {
        await app.prisma.user.update({
          where: { id: reportedId },
          data: { isBanned: true },
        });
        app.log.warn(
          { reportedId, count: recentOpenReports },
          "auto-soft-banned user pending review"
        );
      }

      return reply.code(201).send({ data: { id: report.id, status: report.status } });
    }
  );
}

import type { FastifyInstance } from "fastify";
import { PremiumTier } from "@prisma/client";
import { MATCHING } from "@potion/shared";

interface RevenueCatEvent {
  type: string;
  app_user_id: string;
  expiration_at_ms: number | null;
}

interface RevenueCatWebhookBody {
  event: RevenueCatEvent;
  api_version: string;
}

export default async function premiumRoutes(app: FastifyInstance) {
  // GET /premium/status — current tier + today's usage counts
  app.get("/status", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user;

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [user, usage] = await Promise.all([
      app.prisma.user.findUnique({
        where: { id: userId },
        select: { premiumTier: true, premiumExpiresAt: true },
      }),
      app.prisma.dailyUsage.findFirst({
        where: { userId, date: today },
        select: { matchCount: true, rapidFireCount: true },
      }),
    ]);

    if (!user) return reply.notFound("User not found");

    const isFree = user.premiumTier === PremiumTier.FREE;

    return {
      data: {
        tier: user.premiumTier,
        expiresAt: user.premiumExpiresAt,
        usage: {
          likesToday: usage?.matchCount ?? 0,
          likeLimit: isFree ? MATCHING.FREE_DAILY_LIMIT : null,
          rapidFireToday: usage?.rapidFireCount ?? 0,
          rapidFireLimit: isFree ? MATCHING.FREE_RAPIDFIRE_LIMIT : null,
        },
      },
    };
  });

  // GET /premium/liked-me — who liked you (Potion Plus only)
  // PRIVACY: only returns name, age, one photo — no location data
  app.get("/liked-me", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user;

    const user = await app.prisma.user.findUnique({
      where: { id: userId },
      select: { premiumTier: true },
    });

    if (user?.premiumTier !== PremiumTier.POTION_PLUS) {
      return reply.forbidden("Potion Plus is required to see who liked you");
    }

    // Users I've already swiped on (exclude them — decision already made)
    const mySwipes = await app.prisma.swipe.findMany({
      where: { swiperId: userId },
      select: { swipedId: true },
    });
    const alreadySwiped = new Set(mySwipes.map((s) => s.swipedId));

    const incomingLikes = await app.prisma.swipe.findMany({
      where: { swipedId: userId, action: "LIKE" },
      include: {
        swiper: {
          select: {
            id: true,
            profile: { select: { name: true, birthdate: true } },
            photos: { select: { url: true }, orderBy: { order: "asc" }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const today = new Date();
    const result = incomingLikes
      .filter((s) => !alreadySwiped.has(s.swiperId) && s.swiper.profile)
      .map((s) => {
        const birth = new Date(s.swiper.profile!.birthdate);
        const hadBirthday =
          today >= new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
        const age =
          today.getFullYear() - birth.getFullYear() - (hadBirthday ? 0 : 1);
        return {
          userId: s.swiperId,
          name: s.swiper.profile!.name,
          age,
          photoUrl: s.swiper.photos[0]?.url ?? null,
          likedAt: s.createdAt,
        };
      });

    return { data: result };
  });

  // POST /premium/webhook — RevenueCat subscription lifecycle events
  // Not authenticated — RevenueCat calls this server-to-server with a shared secret
  app.post("/webhook", async (req, reply) => {
    const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
    if (secret && req.headers.authorization !== `Bearer ${secret}`) {
      return reply.code(401).send({ message: "Unauthorized" });
    }

    const body = req.body as RevenueCatWebhookBody;
    if (!body?.event?.app_user_id) {
      return reply.badRequest("Missing event.app_user_id");
    }

    const { event } = body;
    const userId = event.app_user_id;

    const user = await app.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    // Silently accept unknown IDs — could be sandbox events or deleted accounts
    if (!user) return reply.code(200).send({ received: true });

    switch (event.type) {
      case "INITIAL_PURCHASE":
      case "RENEWAL":
      case "UNCANCELLATION": {
        // Use the expiry from RevenueCat; fall back to 30 days if missing
        const expiresAt = event.expiration_at_ms
          ? new Date(event.expiration_at_ms)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await app.prisma.user.update({
          where: { id: userId },
          data: { premiumTier: PremiumTier.POTION_PLUS, premiumExpiresAt: expiresAt },
        });
        break;
      }

      // CANCELLATION — user cancelled but still has access until expiry.
      // RevenueCat fires EXPIRATION when access actually ends; we wait for that.
      case "EXPIRATION":
      case "BILLING_ISSUE": {
        await app.prisma.user.update({
          where: { id: userId },
          data: { premiumTier: PremiumTier.FREE, premiumExpiresAt: null },
        });
        break;
      }

      default:
        break;
    }

    return reply.code(200).send({ received: true });
  });
}

import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { VenueZone, PremiumTier } from "@prisma/client";
import { haversineKm, orderMatchPair, checkDailyLimit } from "../utils/db";
import { REDIS_KEYS, TTL } from "../utils/redis-keys";
import { enqueueRapidFireGeneration } from "../jobs/rapidfire.job";
import { sendPushNotification } from "../services/push.service";
import { RAPID_FIRE } from "@potion/shared";

const VENUE_SEARCH_RADIUS_KM = 5;

const checkinBody = z.object({
  zone: z.nativeEnum(VenueZone).default(VenueZone.OTHER),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

export default async function venueRoutes(app: FastifyInstance) {
  // GET /venues?lat=&lon= — nearby venues with live attendee counts
  app.get("/", { onRequest: [app.authenticate] }, async (req, reply) => {
    const query = req.query as { lat?: string; lon?: string };
    const lat = parseFloat(query.lat ?? "");
    const lon = parseFloat(query.lon ?? "");

    if (isNaN(lat) || isNaN(lon)) {
      return reply.badRequest("lat and lon query params are required");
    }

    const venues = await app.prisma.venue.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        address: true,
        latitude: true,
        longitude: true,
        radiusMeters: true,
      },
    });

    const { userId } = req.user;
    const now = Math.floor(Date.now() / 1000);

    const myCheckInRaw = await app.redis.get(REDIS_KEYS.userCheckIn(userId));
    const myCheckIn = myCheckInRaw
      ? (JSON.parse(myCheckInRaw) as { venueId: string; zone: string })
      : null;

    const results = await Promise.all(
      venues.map(async (v) => {
        const distanceKm = haversineKm(lat, lon, v.latitude, v.longitude);
        if (distanceKm > VENUE_SEARCH_RADIUS_KM) return null;

        // Prune expired entries then count live ones
        await app.redis.zremrangebyscore(REDIS_KEYS.venueCheckIns(v.id), 0, now - 1);
        const attendeeCount = await app.redis.zcount(
          REDIS_KEYS.venueCheckIns(v.id),
          now,
          "+inf"
        );

        return {
          id: v.id,
          name: v.name,
          address: v.address,
          distanceKm: Math.round(distanceKm * 10) / 10,
          radiusMeters: v.radiusMeters,
          attendeeCount,
          isCheckedIn: myCheckIn?.venueId === v.id,
          myZone: myCheckIn?.venueId === v.id ? myCheckIn.zone : null,
        };
      })
    );

    const sorted = (results.filter(Boolean) as NonNullable<(typeof results)[0]>[]).sort(
      (a, b) => a.distanceKm - b.distanceKm
    );

    return { data: sorted };
  });

  // POST /venues/:id/checkin
  app.post("/:id/checkin", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { id: venueId } = req.params as { id: string };
    const parsed = checkinBody.safeParse(req.body);
    if (!parsed.success) return reply.badRequest(parsed.error.errors[0].message);

    const { zone, lat, lon } = parsed.data;
    const { userId } = req.user;

    const venue = await app.prisma.venue.findUnique({
      where: { id: venueId, isActive: true },
    });
    if (!venue) return reply.notFound("Venue not found");

    // Geofence — user must be within venue radius
    // PRIVACY: we receive the user's coordinates only for this server-side check;
    // we never store them on this endpoint or expose them to other users.
    const distanceMeters = haversineKm(lat, lon, venue.latitude, venue.longitude) * 1000;
    if (distanceMeters > venue.radiusMeters) {
      return reply.badRequest(
        `You must be within ${venue.radiusMeters}m of ${venue.name} to check in`
      );
    }

    const expiresAt = new Date(Date.now() + TTL.CHECK_IN_SECONDS * 1000);
    const expiryScore = Math.floor(expiresAt.getTime() / 1000);

    // Remove from previous venue if user is checked in elsewhere
    const existingRaw = await app.redis.get(REDIS_KEYS.userCheckIn(userId));
    if (existingRaw) {
      const prev = JSON.parse(existingRaw) as { venueId: string };
      await app.redis.zrem(REDIS_KEYS.venueCheckIns(prev.venueId), userId);
    }

    await app.prisma.checkIn.create({
      data: { userId, venueId, zone, expiresAt },
    });

    await Promise.all([
      app.redis.zadd(REDIS_KEYS.venueCheckIns(venueId), expiryScore, userId),
      app.redis.setex(
        REDIS_KEYS.userCheckIn(userId),
        TTL.CHECK_IN_SECONDS,
        JSON.stringify({ venueId, zone })
      ),
    ]);

    return reply.code(201).send({
      data: { venueId, venueName: venue.name, zone, expiresAt },
    });
  });

  // DELETE /venues/checkin — manual checkout
  app.delete("/checkin", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user;

    const existingRaw = await app.redis.get(REDIS_KEYS.userCheckIn(userId));
    if (!existingRaw) return reply.notFound("Not currently checked in");

    const { venueId } = JSON.parse(existingRaw) as { venueId: string };

    await Promise.all([
      app.redis.zrem(REDIS_KEYS.venueCheckIns(venueId), userId),
      app.redis.del(REDIS_KEYS.userCheckIn(userId)),
    ]);

    return { data: { success: true } };
  });

  // GET /venues/:id/attendees — anonymised list of active check-ins (excludes self)
  // PRIVACY: returns first name only, age (not birthdate), zone, one photo — never GPS
  app.get("/:id/attendees", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { id: venueId } = req.params as { id: string };
    const { userId } = req.user;

    const venue = await app.prisma.venue.findUnique({
      where: { id: venueId, isActive: true },
      select: { id: true },
    });
    if (!venue) return reply.notFound("Venue not found");

    const now = Math.floor(Date.now() / 1000);

    // Prune expired then fetch live user IDs
    await app.redis.zremrangebyscore(REDIS_KEYS.venueCheckIns(venueId), 0, now - 1);
    const allIds = await app.redis.zrangebyscore(
      REDIS_KEYS.venueCheckIns(venueId),
      now,
      "+inf"
    );

    const otherIds = allIds.filter((id) => id !== userId);
    if (otherIds.length === 0) return { data: [] };

    // Resolve each attendee's zone from their personal Redis key
    const zoneEntries = await Promise.all(
      otherIds.map(async (uid) => {
        const raw = await app.redis.get(REDIS_KEYS.userCheckIn(uid));
        if (!raw) return null;
        const parsed = JSON.parse(raw) as { venueId: string; zone: string };
        return parsed.venueId === venueId ? { uid, zone: parsed.zone } : null;
      })
    );

    const zoneMap: Record<string, string> = {};
    for (const entry of zoneEntries) {
      if (entry) zoneMap[entry.uid] = entry.zone;
    }

    const profiles = await app.prisma.user.findMany({
      where: { id: { in: otherIds }, isActive: true, isBanned: false },
      select: {
        id: true,
        profile: { select: { name: true, birthdate: true } },
        photos: { select: { url: true }, orderBy: { order: "asc" }, take: 1 },
      },
    });

    const today = new Date();
    const attendees = profiles
      .filter((u) => u.profile !== null)
      .map((u) => {
        const birth = new Date(u.profile!.birthdate);
        const hadBirthdayThisYear =
          today >=
          new Date(today.getFullYear(), birth.getMonth(), birth.getDate());
        const age =
          today.getFullYear() - birth.getFullYear() - (hadBirthdayThisYear ? 0 : 1);

        return {
          userId: u.id,
          firstName: u.profile!.name.split(" ")[0],
          age,
          zone: (zoneMap[u.id] ?? "OTHER") as VenueZone,
          photoUrl: u.photos[0]?.url ?? null,
        };
      });

    return { data: attendees };
  });

  // POST /venues/:id/attendees/:attendeeId/rapidfire — initiate rapid-fire with a co-attendee
  app.post(
    "/:id/attendees/:attendeeId/rapidfire",
    { onRequest: [app.authenticate] },
    async (req, reply) => {
      const { id: venueId, attendeeId } = req.params as {
        id: string;
        attendeeId: string;
      };
      const { userId } = req.user;

      if (userId === attendeeId) return reply.badRequest("Cannot rapid-fire with yourself");

      // Both must still be checked in at this venue
      const [myRaw, theirRaw] = await Promise.all([
        app.redis.get(REDIS_KEYS.userCheckIn(userId)),
        app.redis.get(REDIS_KEYS.userCheckIn(attendeeId)),
      ]);

      const myData = myRaw ? (JSON.parse(myRaw) as { venueId: string }) : null;
      const theirData = theirRaw ? (JSON.parse(theirRaw) as { venueId: string }) : null;

      if (myData?.venueId !== venueId) {
        return reply.badRequest("You are not checked in at this venue");
      }
      if (theirData?.venueId !== venueId) {
        return reply.badRequest("That person is no longer at this venue");
      }

      // Return existing active session rather than creating a duplicate
      const { user1Id, user2Id } = orderMatchPair(userId, attendeeId);
      const existingMatch = await app.prisma.match.findUnique({
        where: { user1Id_user2Id: { user1Id, user2Id } },
        include: { rapidFireSession: true },
      });

      if (existingMatch) {
        if (
          existingMatch.status === "PENDING_RAPIDFIRE" ||
          existingMatch.status === "RAPIDFIRE_IN_PROGRESS"
        ) {
          return {
            data: {
              matchId: existingMatch.id,
              sessionId: existingMatch.rapidFireSession!.id,
              existing: true,
            },
          };
        }
        if (existingMatch.status === "CHAT_UNLOCKED") {
          return reply.conflict("You already have an unlocked chat with this person");
        }
        // REJECTED or EXPIRED — allow a fresh attempt at a venue
      }

      // Daily rapid-fire limit for free tier
      const me = await app.prisma.user.findUnique({
        where: { id: userId },
        select: { premiumTier: true, profile: { select: { name: true } } },
      });

      if (me?.premiumTier === PremiumTier.FREE) {
        const { allowed, current, limit } = await checkDailyLimit(
          app.prisma,
          userId,
          "rapidFireCount"
        );
        if (!allowed) {
          return reply.code(429).send({
            message: `Daily rapid-fire limit reached (${limit}/day). Upgrade to Potion Plus for unlimited rapid-fire.`,
            current,
            limit,
          });
        }
      }

      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      await app.prisma.dailyUsage.upsert({
        where: { userId_date: { userId, date: today } },
        create: { userId, date: today, rapidFireCount: 1 },
        update: { rapidFireCount: { increment: 1 } },
      });

      // Generous session window (questions take ~10s each × 5 questions + voting)
      const expiresAt = new Date(Date.now() + RAPID_FIRE.TIMER_SECONDS * 1000 * 100);

      const match = await app.prisma.match.create({
        data: {
          user1Id,
          user2Id,
          status: "PENDING_RAPIDFIRE",
          rapidFireSession: {
            create: { status: "WAITING", expiresAt },
          },
        },
        include: { rapidFireSession: true },
      });

      await enqueueRapidFireGeneration({ matchId: match.id, user1Id, user2Id });

      // Real-time notification to both users
      const [sock1, sock2] = await Promise.all([
        app.redis.get(REDIS_KEYS.userSocket(user1Id)),
        app.redis.get(REDIS_KEYS.userSocket(user2Id)),
      ]);

      const payload = {
        matchId: match.id,
        rapidFireSessionId: match.rapidFireSession!.id,
        fromVenue: true,
      };
      if (sock1) app.io.to(sock1).emit("match:new", payload);
      if (sock2) app.io.to(sock2).emit("match:new", payload);

      // Push to the other user if they're not connected to the socket
      const other = await app.prisma.user.findUnique({
        where: { id: attendeeId },
        select: { pushToken: true },
      });
      const venue = await app.prisma.venue.findUnique({
        where: { id: venueId },
        select: { name: true },
      });

      if (other?.pushToken) {
        await sendPushNotification({
          to: other.pushToken,
          title: "Rapid-Fire Invite! ⚡",
          body: `${me?.profile?.name ?? "Someone"} wants to rapid-fire with you at ${venue?.name ?? "your venue"}!`,
          data: {
            type: "RAPIDFIRE_INVITE",
            matchId: match.id,
            sessionId: match.rapidFireSession!.id,
          },
        });
      }

      return reply.code(201).send({
        data: {
          matchId: match.id,
          sessionId: match.rapidFireSession!.id,
          existing: false,
        },
      });
    }
  );
}

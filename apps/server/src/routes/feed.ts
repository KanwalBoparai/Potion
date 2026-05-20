import type { FastifyInstance } from "fastify";
import { haversineKm } from "../utils/db";

const FEED_PAGE_SIZE = 20;
const MAX_EXCLUDE_HISTORY = 1_000;

interface FeedProfile {
  id: string;
  name: string;
  age: number;
  gender: string;
  bio: string | null;
  distanceKm: number | null;
  photos: { id: string; url: string; order: number }[];
  interests: { id: string; name: string; category: string }[];
}

function computeAge(birthdate: Date): number {
  const today = new Date();
  let age = today.getFullYear() - birthdate.getFullYear();
  const m = today.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthdate.getDate())) age--;
  return age;
}

export default async function feedRoutes(app: FastifyInstance) {
  // GET /feed?cursor=<lastSeenId>
  app.get(
    "/",
    { onRequest: [app.authenticate] },
    async (req, reply) => {
      const { userId } = req.user;

      const me = await app.prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true },
      });

      if (!me?.profile) {
        return reply.badRequest("Complete your profile before browsing");
      }

      const profile = me.profile;

      // Age range: convert preference into birthdate bounds
      const now = new Date();
      const oldestBirthdate = new Date(now.getFullYear() - profile.ageMax, 0, 1);
      const youngestBirthdate = new Date(now.getFullYear() - profile.ageMin, 11, 31);

      // Exclude users already swiped (capped for query performance)
      const recentSwipes = await app.prisma.swipe.findMany({
        where: { swiperId: userId },
        select: { swipedId: true },
        orderBy: { createdAt: "desc" },
        take: MAX_EXCLUDE_HISTORY,
      });
      const excludeIds = [userId, ...recentSwipes.map((s) => s.swipedId)];

      // Core feed query — gender and age filtered, mutual preference check
      const candidates = await app.prisma.user.findMany({
        where: {
          id: { notIn: excludeIds },
          isActive: true,
          isBanned: false,
          profile: {
            // Their gender must match my preference
            gender: { in: profile.genderPref as any },
            // My gender must be in their preference
            genderPref: { has: profile.gender as any },
            // Age range
            birthdate: { gte: oldestBirthdate, lte: youngestBirthdate },
            // They must also want my age
            ageMin: { lte: computeAge(profile.birthdate) },
            ageMax: { gte: computeAge(profile.birthdate) },
          },
        },
        include: {
          profile: {
            include: {
              interests: { include: { interest: true } },
            },
          },
          photos: { orderBy: { order: "asc" } },
        },
        take: FEED_PAGE_SIZE * 3, // over-fetch so distance filter has room
      });

      // Distance filter + sort (only if current user has location)
      let results = candidates;

      if (profile.latitude !== null && profile.longitude !== null) {
        results = candidates
          .filter((c) => {
            if (!c.profile?.latitude || !c.profile?.longitude) return true; // show if no location
            const km = haversineKm(
              profile.latitude!,
              profile.longitude!,
              c.profile.latitude,
              c.profile.longitude
            );
            return km <= (profile.maxDistanceKm ?? 9999);
          })
          .sort((a, b) => {
            if (!a.profile?.latitude || !b.profile?.latitude) return 0;
            const dA = haversineKm(profile.latitude!, profile.longitude!, a.profile.latitude!, a.profile.longitude!);
            const dB = haversineKm(profile.latitude!, profile.longitude!, b.profile.latitude!, b.profile.longitude!);
            return dA - dB;
          });
      }

      const page = results.slice(0, FEED_PAGE_SIZE).map((c): FeedProfile => {
        let distanceKm: number | null = null;
        if (profile.latitude && profile.longitude && c.profile?.latitude && c.profile?.longitude) {
          distanceKm = Math.round(haversineKm(profile.latitude, profile.longitude, c.profile.latitude, c.profile.longitude));
        }

        return {
          id: c.id,
          name: c.profile!.name,
          age: computeAge(c.profile!.birthdate),
          gender: c.profile!.gender,
          bio: c.profile!.bio,
          distanceKm,
          photos: c.photos.map((p) => ({ id: p.id, url: p.url, order: p.order })),
          interests: c.profile!.interests.map((ui) => ({
            id: ui.interest.id,
            name: ui.interest.name,
            category: ui.interest.category,
          })),
        };
      });

      return { data: page, hasMore: results.length > FEED_PAGE_SIZE };
    }
  );
}

import type { PrismaClient } from "@prisma/client";
import { MATCHING } from "@potion/shared";

// Ensures user1Id < user2Id so (A,B) and (B,A) always map to the same row
export function orderMatchPair(
  idA: string,
  idB: string
): { user1Id: string; user2Id: string } {
  return idA < idB
    ? { user1Id: idA, user2Id: idB }
    : { user1Id: idB, user2Id: idA };
}

// Returns today's DailyUsage row, creating it if it doesn't exist
export async function getOrCreateDailyUsage(
  prisma: PrismaClient,
  userId: string
) {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  return prisma.dailyUsage.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today },
    update: {},
  });
}

// Haversine distance in km — used for server-side distance filtering
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

// Checks whether a user has hit their daily free-tier limit
export async function checkDailyLimit(
  prisma: PrismaClient,
  userId: string,
  field: "matchCount" | "rapidFireCount"
): Promise<{ allowed: boolean; current: number; limit: number }> {
  const usage = await getOrCreateDailyUsage(prisma, userId);
  const limit =
    field === "matchCount"
      ? MATCHING.FREE_DAILY_LIMIT
      : MATCHING.FREE_RAPIDFIRE_LIMIT;
  const current = usage[field];
  return { allowed: current < limit, current, limit };
}

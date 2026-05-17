// Central registry of all Redis key patterns.
// Keeps TTLs and key shapes in one place.

export const REDIS_KEYS = {
  // Auth
  refreshToken: (token: string) => `rt:${token}`,
  otpCode: (phone: string) => `otp:${phone}`,

  // Online presence
  userOnline: (userId: string) => `online:${userId}`,
  userSocket: (userId: string) => `socket:${userId}`,

  // Active check-ins — stored as sorted sets keyed by venue, scored by expiry
  venueCheckIns: (venueId: string) => `checkin:venue:${venueId}`,
  userCheckIn: (userId: string) => `checkin:user:${userId}`,

  // Rapid-fire session state (answers, timer, room)
  rapidFireRoom: (sessionId: string) => `rf:room:${sessionId}`,
  rapidFireTimer: (sessionId: string) => `rf:timer:${sessionId}`,

  // Feed cursor — last seen profile id per user
  feedCursor: (userId: string) => `feed:cursor:${userId}`,

  // Rate limiting (in addition to @fastify/rate-limit)
  dailyMatches: (userId: string) => `limit:matches:${userId}`,
} as const;

export const TTL = {
  OTP_SECONDS: 600,          // 10 min
  REFRESH_TOKEN_DAYS: 30,
  USER_ONLINE_SECONDS: 60,   // heartbeat refreshes this
  CHECK_IN_SECONDS: 10_800,  // 3 hours
  RAPID_FIRE_SECONDS: 600,   // 10 min max session window
  FEED_CURSOR_HOURS: 24,
} as const;

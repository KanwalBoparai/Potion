export const RAPID_FIRE = {
  QUESTION_COUNT_MIN: 5,
  QUESTION_COUNT_MAX: 7,
  TIMER_SECONDS: 15,
  VOTE_TIMEOUT_SECONDS: 30,
} as const;

export const CHECKIN = {
  EXPIRY_HOURS: 3,
  GEOFENCE_RADIUS_METERS: 150,
} as const;

export const MATCHING = {
  FREE_DAILY_LIMIT: 3,
  FREE_RAPIDFIRE_LIMIT: 1,
  DEFAULT_DISTANCE_KM: 25,
  DEFAULT_AGE_MIN: 18,
  DEFAULT_AGE_MAX: 99,
} as const;

export const PHOTOS = {
  MIN_COUNT: 1,
  MAX_COUNT: 6,
  MAX_SIZE_MB: 10,
  ALLOWED_TYPES: ["image/jpeg", "image/png", "image/webp"] as const,
} as const;

export const CHAT = {
  LOVE_GURU_CONTEXT_MESSAGES: 10,
  MAX_MESSAGE_LENGTH: 1000,
} as const;

export const PREMIUM = {
  MONTHLY_PRICE_USD: 9.99,
  REVENUECAT_OFFERING: "potion_plus_monthly",
} as const;

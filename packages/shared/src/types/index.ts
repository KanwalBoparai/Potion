// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JWTPayload {
  userId: string;
  phone: string;
  type: "access" | "refresh";
}

// ─── User / Profile ──────────────────────────────────────────────────────────

export type Gender = "man" | "woman" | "nonbinary" | "other";

export interface UserProfile {
  id: string;
  phone: string;
  name: string;
  age: number;
  gender: Gender;
  bio: string | null;
  interests: string[];
  photos: PhotoItem[];
  preferences: MatchPreferences;
}

export interface PhotoItem {
  id: string;
  url: string;
  order: number;
}

export interface MatchPreferences {
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  genders: Gender[];
}

// ─── Matching ─────────────────────────────────────────────────────────────────

export type SwipeAction = "like" | "pass";

export interface MatchResult {
  matchId: string;
  otherUser: Pick<UserProfile, "id" | "name" | "age" | "photos">;
  rapidFireReady: boolean;
}

// ─── Rapid-fire ───────────────────────────────────────────────────────────────

export interface RapidFireQuestion {
  id: string;
  text: string;
  order: number;
}

export interface RapidFireAnswer {
  questionId: string;
  userId: string;
  answer: string;
  submittedAt: string;
}

export interface RapidFireResult {
  sessionId: string;
  questions: RapidFireQuestion[];
  answers: Record<string, { user1: string; user2: string }>;
  user1Vote: boolean | null;
  user2Vote: boolean | null;
  chatUnlocked: boolean;
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  text: string;
  readAt: string | null;
  createdAt: string;
}

// ─── Venue / Check-in ─────────────────────────────────────────────────────────

export type VenueZone = "entrance" | "bar" | "dance_floor" | "upstairs" | "patio" | "other";

export interface Venue {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface CheckIn {
  id: string;
  venueId: string;
  userId: string;
  zone: VenueZone;
  expiresAt: string;
}

export interface AnonymousCheckIn {
  checkInId: string;
  firstName: string;
  age: number;
  photoUrl: string;
  zone: VenueZone;
}

// ─── API Responses ────────────────────────────────────────────────────────────

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
}

// ─── Socket Events ────────────────────────────────────────────────────────────

export type SocketEvent =
  | "join_match"
  | "leave_match"
  | "message:send"
  | "message:received"
  | "message:read"
  | "typing:start"
  | "typing:stop"
  | "rapidfire:join"
  | "rapidfire:answer"
  | "rapidfire:vote"
  | "rapidfire:result"
  | "checkin:update"
  | "match:new";

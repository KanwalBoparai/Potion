import { Queue, Worker, type Processor } from "bullmq";
import IORedis from "ioredis";

// BullMQ requires maxRetriesPerRequest: null — separate from the app Redis client
function makeConnection() {
  return new IORedis({
    host: process.env.REDIS_HOST ?? "localhost",
    port: parseInt(process.env.REDIS_PORT ?? "6379", 10),
    password: process.env.REDIS_PASSWORD,
    maxRetriesPerRequest: null,
  });
}

export const QUEUES = {
  RAPID_FIRE: "rapid-fire",
  NOTIFICATIONS: "notifications",
  PUSH: "push",
  PHOTO: "photo",
  VERIFY: "verify",
  ACCOUNT: "account",
  DIGEST: "digest",
} as const;

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 2_000 },
  removeOnComplete: 100,
  removeOnFail: 200,
};

export const rapidFireQueue = new Queue(QUEUES.RAPID_FIRE, {
  connection: makeConnection(),
  defaultJobOptions,
});

// ── Trust / fan-out / async work ─────────────────────────────────────────────

/** Send Expo push notifications (new match, new message, "they're here too"). */
export const pushQueue = new Queue(QUEUES.PUSH, {
  connection: makeConnection(),
  defaultJobOptions,
});

/** Image pipeline: NSFW scan, resize variants, S3 upload, DB write. */
export const photoQueue = new Queue(QUEUES.PHOTO, {
  connection: makeConnection(),
  defaultJobOptions,
});

/** Selfie ↔ profile photo face match (Rekognition or equivalent). */
export const verifyQueue = new Queue(QUEUES.VERIFY, {
  connection: makeConnection(),
  defaultJobOptions,
});

/** Cascade-delete S3 photos after a user requests account deletion. */
export const accountQueue = new Queue(QUEUES.ACCOUNT, {
  connection: makeConnection(),
  defaultJobOptions: { ...defaultJobOptions, attempts: 5 },
});

/** Weekly digest emails / "new people near you" re-engagement. */
export const digestQueue = new Queue(QUEUES.DIGEST, {
  connection: makeConnection(),
  defaultJobOptions,
});

/**
 * Convenience helpers callers use instead of touching queues directly.
 * Keeps job-name strings in one place.
 */
export const jobs = {
  push: (data: { userId: string; title: string; body: string; payload?: Record<string, unknown> }) =>
    pushQueue.add("send", data),
  processPhoto: (data: { photoId: string; userId: string }) =>
    photoQueue.add("process", data),
  verifyPhoto: (data: { userId: string; selfieUrl: string }) =>
    verifyQueue.add("selfie", data),
  scrubAccount: (data: { userId: string }) => accountQueue.add("scrub", data),
  sendWeeklyDigest: (data: { userId: string }) => digestQueue.add("weekly", data),
};

// Initializer hook for app.ts — currently nothing to do at boot since the
// queue clients connect lazily on first enqueue. Kept for symmetry with
// startCrons() and to provide a single place to add health-check probes later.
export function initQueue(_log?: { info: (...a: unknown[]) => void }): void {
  // intentionally empty
}

export function createWorker<T>(
  queueName: string,
  processor: Processor<T>
): Worker<T> {
  return new Worker<T>(queueName, processor, {
    connection: makeConnection(),
    concurrency: 5,
  });
}

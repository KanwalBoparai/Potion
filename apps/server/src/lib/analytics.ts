/**
 * Server-side analytics shim (PostHog).
 *
 * To enable: `npm i posthog-node -w apps/server` and set POSTHOG_KEY.
 *
 * Use this for events the server is best positioned to record:
 *   - account_deleted, data_exported (compliance audit trail)
 *   - report_filed, user_banned
 *   - match_created, message_sent (server-of-record, dedupes client retries)
 */

type Anyable = Record<string, unknown>;

interface PHShape {
  capture: (params: { distinctId: string; event: string; properties?: Anyable }) => void;
  shutdown: () => Promise<void>;
}

let impl: PHShape | null = null;

export function initAnalytics(): void {
  const key = process.env.POSTHOG_KEY;
  if (!key) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PostHog } = require("posthog-node");
    impl = new PostHog(key, { host: process.env.POSTHOG_HOST ?? "https://us.i.posthog.com" });
    // eslint-disable-next-line no-console
    console.log("[analytics] PostHog initialized");
  } catch {
    // posthog-node not installed — keep no-op
  }
}

export function track(userId: string, event: string, properties?: Anyable): void {
  if (impl) {
    impl.capture({ distinctId: userId, event, properties });
  }
}

export async function shutdownAnalytics(): Promise<void> {
  if (impl) await impl.shutdown();
}

// Mirror the event names from mobile/observability.ts so client + server agree.
export const SERVER_EVENTS = {
  ACCOUNT_DELETED: "account_deleted",
  DATA_EXPORTED: "data_exported",
  USER_REPORTED: "user_reported",
  USER_BLOCKED: "user_blocked",
  USER_BANNED: "user_banned",
  MATCH_CREATED: "match_created",
  MESSAGE_SENT: "message_sent",
  CHECK_IN_CREATED: "check_in_created",
} as const;

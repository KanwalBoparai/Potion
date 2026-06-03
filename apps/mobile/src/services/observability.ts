/**
 * Observability shim for mobile.
 *
 * - `sentry`: error capture stub. Real impl wraps `sentry-expo` once installed.
 * - `track`: PostHog/Amplitude event helper with an opinionated event taxonomy
 *   so we don't end up with `signup_completed` / `signupCompleted` / `SIGNUP`
 *   scattered across the codebase.
 *
 * To enable Sentry: `npx expo install sentry-expo` and set EXPO_PUBLIC_SENTRY_DSN.
 * To enable PostHog: `npx expo install posthog-react-native` and set EXPO_PUBLIC_POSTHOG_KEY.
 */

type Anyable = Record<string, unknown>;

let sentryImpl: { captureException: (e: unknown) => void; captureMessage: (m: string) => void } | null = null;
let phImpl: { capture: (event: string, props?: Anyable) => void; identify: (id: string, props?: Anyable) => void } | null = null;

export function initObservability(): void {
  // ── Sentry ─────────────────────────────────────────────────────────────
  const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (sentryDsn) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Sentry = require("sentry-expo");
      Sentry.init({
        dsn: sentryDsn,
        enableInExpoDevelopment: false,
        debug: __DEV__,
      });
      sentryImpl = Sentry.Native;
    } catch {
      // sentry-expo not installed — silently skip
    }
  }

  // ── PostHog ────────────────────────────────────────────────────────────
  const phKey = process.env.EXPO_PUBLIC_POSTHOG_KEY;
  const phHost = process.env.EXPO_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com";
  if (phKey) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const PostHog = require("posthog-react-native").default;
      phImpl = new PostHog(phKey, { host: phHost });
    } catch {
      // posthog-react-native not installed — silently skip
    }
  }
}

export const sentry = {
  captureException(e: unknown): void {
    if (sentryImpl) sentryImpl.captureException(e);
    else if (__DEV__) console.warn("[sentry:noop]", e);
  },
  captureMessage(m: string): void {
    if (sentryImpl) sentryImpl.captureMessage(m);
    else if (__DEV__) console.log("[sentry:noop]", m);
  },
};

/**
 * Opinionated event taxonomy. Add new events here so we can audit what
 * we collect in one place (matters for App Store privacy labels + GDPR).
 *
 * Naming: `<noun>_<verb_past_tense>`, lowercase_snake.
 */
export const EVENTS = {
  // Auth
  AUTH_PHONE_ENTERED: "auth_phone_entered",
  AUTH_OTP_VERIFIED: "auth_otp_verified",
  // Onboarding
  ONB_NAME_COMPLETED: "onb_name_completed",
  ONB_DOB_COMPLETED: "onb_dob_completed",
  ONB_PHOTOS_UPLOADED: "onb_photos_uploaded",
  ONB_PROMPTS_COMPLETED: "onb_prompts_completed",
  ONB_VOICE_RECORDED: "onb_voice_recorded",
  ONB_PERMS_GRANTED: "onb_perms_granted",
  ONB_FINISHED: "onb_finished",
  // Discovery
  VENUE_VIEWED: "venue_viewed",
  VENUE_CHECKED_IN: "venue_checked_in",
  // Matching
  MATCH_CREATED: "match_created",
  WE_MET_CONFIRMED: "we_met_confirmed",
  // Chat
  MESSAGE_SENT: "message_sent",
  RAPID_FIRE_STARTED: "rapid_fire_started",
  RAPID_FIRE_COMPLETED: "rapid_fire_completed",
  // Safety
  USER_BLOCKED: "user_blocked",
  USER_REPORTED: "user_reported",
  // Account
  ACCOUNT_DELETED: "account_deleted",
  DATA_EXPORTED: "data_exported",
} as const;

export type EventName = (typeof EVENTS)[keyof typeof EVENTS];

export function track(event: EventName, props?: Anyable): void {
  if (phImpl) {
    phImpl.capture(event, props);
  } else if (__DEV__) {
    console.log("[track:noop]", event, props ?? "");
  }
}

export function identify(userId: string, props?: Anyable): void {
  if (phImpl) phImpl.identify(userId, props);
  if (sentryImpl) (sentryImpl as any).setUser?.({ id: userId });
}

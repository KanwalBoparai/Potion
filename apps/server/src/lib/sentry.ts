/**
 * Sentry stub.
 *
 * The real `@sentry/node` package isn't installed by default — most teams
 * want to opt-in once they have a DSN. This module provides a no-op
 * implementation that's safe to import unconditionally, plus a real
 * implementation when SENTRY_DSN is set and @sentry/node is installed.
 *
 * To enable: `npm i @sentry/node -w apps/server` and set SENTRY_DSN in env.
 */

let initialized = false;

interface SentryShape {
  captureException(e: unknown): void;
  captureMessage(m: string, level?: string): void;
  setUser(u: { id?: string; email?: string } | null): void;
}

let impl: SentryShape = {
  captureException: () => {},
  captureMessage: () => {},
  setUser: () => {},
};

export function initSentry(): void {
  if (initialized) return;
  initialized = true;

  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return; // no-op without DSN

  try {
    // Dynamic import so missing dep doesn't crash boot.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Sentry = require("@sentry/node");
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV ?? "development",
      tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    });
    impl = Sentry;
    // eslint-disable-next-line no-console
    console.log("[sentry] initialized");
  } catch {
    // @sentry/node not installed — keep no-op
  }
}

export const sentry = {
  captureException: (e: unknown) => impl.captureException(e),
  captureMessage: (m: string, level?: string) => impl.captureMessage(m, level),
  setUser: (u: { id?: string; email?: string } | null) => impl.setUser(u),
};

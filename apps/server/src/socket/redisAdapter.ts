import type { Server } from "socket.io";

/**
 * Attach the @socket.io/redis-adapter to a Socket.io server so events can
 * fan out across multiple Node instances. Required the moment you scale
 * past 1 server replica.
 *
 * Opts in only when REDIS_URL is set and the adapter package is installed.
 * Otherwise it's a no-op — keeping single-instance dev frictionless.
 *
 * To enable: `npm i @socket.io/redis-adapter -w apps/server`.
 */
export async function attachRedisAdapter(
  io: Server,
  log: { info: (...a: unknown[]) => void; warn: (...a: unknown[]) => void }
): Promise<void> {
  if (!process.env.REDIS_URL) {
    log.info("[socket] no REDIS_URL — skipping multi-instance adapter");
    return;
  }

  try {
    // Dynamic imports so missing deps don't crash boot.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createAdapter } = require("@socket.io/redis-adapter");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createClient } = require("redis");

    const pub = createClient({ url: process.env.REDIS_URL });
    const sub = pub.duplicate();
    await Promise.all([pub.connect(), sub.connect()]);
    io.adapter(createAdapter(pub, sub));
    log.info("[socket] Redis adapter attached");
  } catch (err) {
    log.warn({ err }, "[socket] Redis adapter not available — staying single-instance");
  }
}

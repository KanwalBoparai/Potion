import type { FastifyInstance } from "fastify";

/**
 * In-process cron scheduler. Lightweight — for anything heavy you'd
 * push to BullMQ's repeat-jobs instead. These run only on the instance
 * they're started on, so once you scale past 1 server you should move
 * them to BullMQ Scheduler or a single dedicated worker process.
 */

interface CronTask {
  name: string;
  intervalMs: number;
  run: (app: FastifyInstance) => Promise<void>;
}

const MIN = 60_000;
const HOUR = 60 * MIN;

const tasks: CronTask[] = [
  {
    name: "expire-check-ins",
    intervalMs: 5 * MIN,
    async run(app) {
      const now = new Date();
      // Check-ins auto-expire on read (`expiresAt > now` filter in queries),
      // but we also want to physically delete old rows so the table stays small.
      // Keep 24h of history for analytics.
      const cutoff = new Date(now.getTime() - 24 * HOUR);
      const { count } = await app.prisma.checkIn.deleteMany({
        where: { expiresAt: { lt: cutoff } },
      });
      if (count > 0) app.log.info({ count }, "[cron] deleted expired check-ins");
    },
  },

  {
    name: "expire-refresh-tokens",
    intervalMs: HOUR,
    async run(app) {
      const { count } = await app.prisma.refreshToken.deleteMany({
        where: { expiresAt: { lt: new Date() } },
      });
      if (count > 0) app.log.info({ count }, "[cron] deleted expired refresh tokens");
    },
  },

  {
    name: "prune-old-daily-usage",
    intervalMs: 6 * HOUR,
    async run(app) {
      const cutoff = new Date(Date.now() - 30 * 24 * HOUR);
      const { count } = await app.prisma.dailyUsage.deleteMany({
        where: { date: { lt: cutoff } },
      });
      if (count > 0) app.log.info({ count }, "[cron] pruned old daily_usage rows");
    },
  },

  {
    name: "soft-mark-inactive-users",
    intervalMs: 12 * HOUR,
    async run(app) {
      // Users with no activity in 90d → flagged inactive (filtered out of feed).
      const cutoff = new Date(Date.now() - 90 * 24 * HOUR);
      const { count } = await app.prisma.user.updateMany({
        where: { lastActiveAt: { lt: cutoff }, isActive: true },
        data: { isActive: false },
      });
      if (count > 0) app.log.info({ count }, "[cron] marked stale users inactive");
    },
  },
];

const timers: ReturnType<typeof setInterval>[] = [];

export function startCrons(app: FastifyInstance): void {
  if (process.env.DISABLE_CRONS === "1") {
    app.log.info("[cron] disabled via DISABLE_CRONS");
    return;
  }
  for (const task of tasks) {
    const tick = async () => {
      try {
        await task.run(app);
      } catch (err) {
        app.log.error({ err, task: task.name }, "[cron] task failed");
      }
    };
    // Stagger first run so they don't all hammer DB at boot
    setTimeout(tick, 30_000 + Math.random() * 30_000);
    timers.push(setInterval(tick, task.intervalMs));
  }
  app.log.info({ tasks: tasks.map((t) => t.name) }, "[cron] scheduler started");

  app.addHook("onClose", async () => {
    timers.forEach((t) => clearInterval(t));
  });
}

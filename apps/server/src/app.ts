import Fastify, { FastifyInstance } from "fastify";
import { Server } from "socket.io";

import corsPlugin from "./plugins/cors";
import helmetPlugin from "./plugins/helmet";
import authPlugin from "./plugins/auth";
import rateLimitPlugin from "./plugins/ratelimit";
import prismaPlugin from "./plugins/prisma";
import redisPlugin from "./plugins/redis";
import sensiblePlugin from "./plugins/sensible";
import multipartPlugin from "./plugins/multipart";

import healthRoutes from "./routes/health";
import authRoutes from "./routes/auth";
import profileRoutes from "./routes/profile";
import photoRoutes from "./routes/photos";
import feedRoutes from "./routes/feed";
import swipeRoutes from "./routes/swipe";
import matchRoutes from "./routes/matches";
import rapidFireRoutes from "./routes/rapidfire";
import chatRoutes from "./routes/chat";
import venueRoutes from "./routes/venue";
import guruRoutes from "./routes/guru";
import premiumRoutes from "./routes/premium";
import safetyRoutes from "./routes/safety";
import accountRoutes from "./routes/account";
import { registerSocketHandlers } from "./socket";
import { attachRedisAdapter } from "./socket/redisAdapter";
import { initSentry } from "./lib/sentry";
import { startCrons } from "./jobs/crons";
import { initQueue } from "./jobs/queue";

export async function buildApp(): Promise<FastifyInstance> {
  initSentry();
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "production"
        ? true
        : {
            transport: {
              target: "pino-pretty",
              options: { colorize: true, translateTime: "SYS:standard" },
            },
          },
    trustProxy: true,
  });

  // ── Plugins (order matters) ───────────────────────────────────────────────
  await app.register(sensiblePlugin);
  await app.register(helmetPlugin);
  await app.register(corsPlugin);
  await app.register(rateLimitPlugin);
  await app.register(prismaPlugin);
  await app.register(redisPlugin);
  await app.register(authPlugin);
  await app.register(multipartPlugin);

  // ── Routes ────────────────────────────────────────────────────────────────
  await app.register(healthRoutes, { prefix: "/health" });
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(profileRoutes, { prefix: "/profile" });
  await app.register(photoRoutes, { prefix: "/photos" });
  await app.register(feedRoutes, { prefix: "/feed" });
  await app.register(swipeRoutes, { prefix: "/swipe" });
  await app.register(matchRoutes, { prefix: "/matches" });
  await app.register(rapidFireRoutes, { prefix: "/rapid-fire" });
  await app.register(chatRoutes, { prefix: "/chat" });
  await app.register(venueRoutes, { prefix: "/venues" });
  await app.register(guruRoutes, { prefix: "/guru" });
  await app.register(premiumRoutes, { prefix: "/premium" });
  await app.register(safetyRoutes, { prefix: "/safety" });
  await app.register(accountRoutes, { prefix: "/account" });

  // ── Socket.io ─────────────────────────────────────────────────────────────
  // Attach to Fastify's own HTTP server — shares the same port as REST
  const io = new Server(app.server, {
    cors: {
      origin: process.env.CORS_ORIGIN ?? "*",
      methods: ["GET", "POST"],
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });

  // Attach Redis adapter so socket events broadcast across multiple instances.
  // No-op if REDIS_URL isn't set (single-instance dev).
  await attachRedisAdapter(io, app.log);

  app.decorate("io", io);
  registerSocketHandlers(io, app);

  // Background workers (BullMQ) + cron schedules. Both no-op safely if Redis
  // isn't reachable; the API stays up.
  initQueue(app.log);
  startCrons(app);

  app.addHook("onClose", async () => {
    io.close();
  });

  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    io: Server;
  }
}

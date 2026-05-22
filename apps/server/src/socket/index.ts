import type { Server, Socket } from "socket.io";
import type { FastifyInstance } from "fastify";
import { REDIS_KEYS, TTL } from "../utils/redis-keys";
import { registerRapidFireHandlers } from "./rapidfire.handler";
import { registerChatHandlers } from "./chat.handler";

export function registerSocketHandlers(io: Server, app: FastifyInstance) {
  io.on("connection", async (socket: Socket) => {
    const token = socket.handshake.auth?.token as string | undefined;
    let userId: string | null = null;

    if (token) {
      try {
        const payload = app.jwt.verify<{ userId: string }>(token);
        userId = payload.userId;

        await app.redis.set(
          REDIS_KEYS.userSocket(userId),
          socket.id,
          "EX",
          3600
        );
        await app.redis.set(
          REDIS_KEYS.userOnline(userId),
          "1",
          "EX",
          3600
        );

        socket.join(`user:${userId}`);

        // Register feature-specific handlers
        registerRapidFireHandlers(socket, userId, app.prisma, io);
        registerChatHandlers(socket, userId, app.prisma, io, app.redis);

        app.log.info({ userId, socketId: socket.id }, "Socket authenticated");
      } catch {
        app.log.warn({ socketId: socket.id }, "Socket auth failed");
      }
    }

    socket.on("disconnect", async () => {
      if (userId) {
        await app.redis.del(REDIS_KEYS.userSocket(userId));
        await app.redis.del(REDIS_KEYS.userOnline(userId));
      }
    });
  });
}

import type { Socket, Server } from "socket.io";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { REDIS_KEYS } from "../utils/redis-keys";
import { sendPushNotification } from "../services/push.service";
import { CHAT } from "@potion/shared";

const sendSchema = z.object({
  matchId: z.string(),
  text: z.string().min(1).max(CHAT.MAX_MESSAGE_LENGTH),
  tempId: z.string(), // client-generated ID for optimistic UI
});

const readSchema = z.object({ matchId: z.string() });
const typingSchema = z.object({ matchId: z.string() });

export function registerChatHandlers(
  socket: Socket,
  userId: string,
  prisma: PrismaClient,
  io: Server,
  redis: import("ioredis").default
) {
  // ── message:send ──────────────────────────────────────────────────────────
  socket.on("message:send", async (payload: unknown) => {
    const parsed = sendSchema.safeParse(payload);
    if (!parsed.success) return;

    const { matchId, text, tempId } = parsed.data;

    // Verify sender is a participant in this unlocked chat
    const match = await prisma.match.findFirst({
      where: {
        id: matchId,
        status: "CHAT_UNLOCKED",
        OR: [{ user1Id: userId }, { user2Id: userId }],
      },
      select: { id: true, user1Id: true, user2Id: true },
    });
    if (!match) return;

    const message = await prisma.message.create({
      data: { matchId, senderId: userId, text: text.trim() },
      select: {
        id: true,
        matchId: true,
        senderId: true,
        text: true,
        readAt: true,
        createdAt: true,
      },
    });

    // Update match.updatedAt so chat list re-sorts
    await prisma.match.update({
      where: { id: matchId },
      data: { updatedAt: new Date() },
    });

    const recipientId =
      match.user1Id === userId ? match.user2Id : match.user1Id;

    // Confirm to sender (with tempId for optimistic UI reconciliation)
    io.to(`user:${userId}`).emit("message:confirmed", { tempId, message });

    // Deliver to recipient
    io.to(`user:${recipientId}`).emit("message:received", { message });

    // Push notification if recipient is offline
    const recipientSocketId = await redis.get(
      REDIS_KEYS.userSocket(recipientId)
    );

    if (!recipientSocketId) {
      const recipient = await prisma.user.findUnique({
        where: { id: recipientId },
        select: { pushToken: true, profile: { select: { name: true } } },
      });
      const sender = await prisma.user.findUnique({
        where: { id: userId },
        select: { profile: { select: { name: true } } },
      });

      if (recipient?.pushToken && sender?.profile?.name) {
        await sendPushNotification({
          to: recipient.pushToken,
          title: sender.profile.name,
          body: text.length > 80 ? text.slice(0, 77) + "…" : text,
          data: { matchId, type: "new_message" },
        });
      }
    }
  });

  // ── message:read ──────────────────────────────────────────────────────────
  socket.on("message:read", async (payload: unknown) => {
    const parsed = readSchema.safeParse(payload);
    if (!parsed.success) return;

    const { matchId } = parsed.data;

    const now = new Date();
    // Batch mark all unread messages from the other user as read
    await prisma.message.updateMany({
      where: {
        matchId,
        senderId: { not: userId },
        readAt: null,
      },
      data: { readAt: now },
    });

    // Notify the sender(s) that their messages were read
    const match = await prisma.match.findFirst({
      where: { id: matchId, OR: [{ user1Id: userId }, { user2Id: userId }] },
      select: { user1Id: true, user2Id: true },
    });
    if (!match) return;

    const senderId = match.user1Id === userId ? match.user2Id : match.user1Id;
    io.to(`user:${senderId}`).emit("message:read", {
      matchId,
      readAt: now.toISOString(),
    });
  });

  // ── typing indicators ─────────────────────────────────────────────────────
  socket.on("typing:start", async (payload: unknown) => {
    const parsed = typingSchema.safeParse(payload);
    if (!parsed.success) return;

    const { matchId } = parsed.data;
    const match = await prisma.match.findFirst({
      where: { id: matchId, OR: [{ user1Id: userId }, { user2Id: userId }] },
      select: { user1Id: true, user2Id: true },
    });
    if (!match) return;

    const recipientId = match.user1Id === userId ? match.user2Id : match.user1Id;
    io.to(`user:${recipientId}`).emit("typing:start", { matchId, userId });
  });

  socket.on("typing:stop", async (payload: unknown) => {
    const parsed = typingSchema.safeParse(payload);
    if (!parsed.success) return;

    const { matchId } = parsed.data;
    const match = await prisma.match.findFirst({
      where: { id: matchId, OR: [{ user1Id: userId }, { user2Id: userId }] },
      select: { user1Id: true, user2Id: true },
    });
    if (!match) return;

    const recipientId = match.user1Id === userId ? match.user2Id : match.user1Id;
    io.to(`user:${recipientId}`).emit("typing:stop", { matchId, userId });
  });
}

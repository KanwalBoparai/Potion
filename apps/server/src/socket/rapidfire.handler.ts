import type { Socket } from "socket.io";
import type { PrismaClient } from "@prisma/client";
import type { Server } from "socket.io";
import { z } from "zod";
import * as sessions from "./session-manager";

const joinSchema = z.object({ sessionId: z.string() });
const answerSchema = z.object({
  sessionId: z.string(),
  questionId: z.string(),
  answer: z.string().max(280),
});
const voteSchema = z.object({
  sessionId: z.string(),
  vote: z.boolean(),
});

export function registerRapidFireHandlers(
  socket: Socket,
  userId: string,
  prisma: PrismaClient,
  io: Server
) {
  socket.on("rapidfire:join", async (payload: unknown) => {
    const parsed = joinSchema.safeParse(payload);
    if (!parsed.success) return;
    const { sessionId } = parsed.data;
    socket.join(`rf:${sessionId}`);
    await sessions.joinSession(sessionId, userId, prisma, io);
  });

  socket.on("rapidfire:answer", async (payload: unknown) => {
    const parsed = answerSchema.safeParse(payload);
    if (!parsed.success) return;
    const { sessionId, questionId, answer } = parsed.data;
    await sessions.submitAnswer(sessionId, userId, questionId, answer, prisma, io);
  });

  socket.on("rapidfire:vote", async (payload: unknown) => {
    const parsed = voteSchema.safeParse(payload);
    if (!parsed.success) return;
    const { sessionId, vote } = parsed.data;
    await sessions.submitVote(sessionId, userId, vote, prisma, io);
  });
}

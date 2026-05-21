import Anthropic from "@anthropic-ai/sdk";
import type { PrismaClient } from "@prisma/client";
import type { Server } from "socket.io";
import { createWorker, QUEUES } from "./queue";
import type { RapidFireJobData } from "./rapidfire.job";
import { RAPID_FIRE } from "@potion/shared";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function buildPrompt(
  p1: { name: string; age: number; bio: string | null; interests: string[] },
  p2: { name: string; age: number; bio: string | null; interests: string[] }
): string {
  return `You are generating rapid-fire icebreaker questions for two people who just matched on a dating app.

Person 1: ${p1.name}, ${p1.age}
Bio: ${p1.bio ?? "No bio"}
Interests: ${p1.interests.join(", ") || "None listed"}

Person 2: ${p2.name}, ${p2.age}
Bio: ${p2.bio ?? "No bio"}
Interests: ${p2.interests.join(", ") || "None listed"}

Generate exactly ${RAPID_FIRE.QUESTION_COUNT_MIN + 1} fun, personalized rapid-fire questions that:
- Draw from their specific interests and bios (avoid generic questions)
- Reveal personality quickly — opinions, hypotheticals, preferences
- Are warm and playful, not invasive
- Can be answered in 1–2 sentences within 15 seconds
- Are appropriate for two strangers getting to know each other

Return ONLY a valid JSON array of strings. No explanation, no markdown, no extra text:
["question 1", "question 2", ...]`;
}

function parseQuestions(text: string): string[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("No JSON array found in Claude response");
  const parsed = JSON.parse(match[0]);
  if (!Array.isArray(parsed) || parsed.some((q) => typeof q !== "string")) {
    throw new Error("Invalid question format from Claude");
  }
  return parsed.slice(0, RAPID_FIRE.QUESTION_COUNT_MAX);
}

function computeAge(birthdate: Date): number {
  const today = new Date();
  let age = today.getFullYear() - birthdate.getFullYear();
  const m = today.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthdate.getDate())) age--;
  return age;
}

export function startRapidFireWorker(prisma: PrismaClient, io: Server) {
  return createWorker<RapidFireJobData>(
    QUEUES.RAPID_FIRE,
    async (job) => {
      const { matchId, user1Id, user2Id } = job.data;

      // Fetch both profiles
      const [u1, u2] = await Promise.all([
        prisma.user.findUnique({
          where: { id: user1Id },
          include: {
            profile: {
              include: { interests: { include: { interest: true } } },
            },
          },
        }),
        prisma.user.findUnique({
          where: { id: user2Id },
          include: {
            profile: {
              include: { interests: { include: { interest: true } } },
            },
          },
        }),
      ]);

      if (!u1?.profile || !u2?.profile) {
        throw new Error(`Profiles missing for match ${matchId}`);
      }

      const p1 = {
        name: u1.profile.name,
        age: computeAge(u1.profile.birthdate),
        bio: u1.profile.bio,
        interests: u1.profile.interests.map((ui) => ui.interest.name),
      };
      const p2 = {
        name: u2.profile.name,
        age: computeAge(u2.profile.birthdate),
        bio: u2.profile.bio,
        interests: u2.profile.interests.map((ui) => ui.interest.name),
      };

      // Call Claude API
      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1024,
        messages: [{ role: "user", content: buildPrompt(p1, p2) }],
      });

      const rawText =
        response.content[0].type === "text" ? response.content[0].text : "";
      const questions = parseQuestions(rawText);

      // Save questions + update session status in one transaction
      const session = await prisma.rapidFireSession.findFirst({
        where: { matchId },
      });
      if (!session) throw new Error(`No session for match ${matchId}`);

      await prisma.$transaction([
        ...questions.map((text, order) =>
          prisma.rapidFireQuestion.create({
            data: { sessionId: session.id, text, order },
          })
        ),
        prisma.rapidFireSession.update({
          where: { id: session.id },
          data: { status: "IN_PROGRESS" },
        }),
        prisma.match.update({
          where: { id: matchId },
          data: { status: "RAPIDFIRE_IN_PROGRESS" },
        }),
      ]);

      // Notify both users that questions are ready
      io.to(`user:${user1Id}`).emit("rapidfire:ready", {
        sessionId: session.id,
        matchId,
      });
      io.to(`user:${user2Id}`).emit("rapidfire:ready", {
        sessionId: session.id,
        matchId,
      });

      return { sessionId: session.id, questionCount: questions.length };
    }
  );
}

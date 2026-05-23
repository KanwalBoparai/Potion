import type { FastifyInstance } from "fastify";
import Anthropic from "@anthropic-ai/sdk";
import { PremiumTier } from "@prisma/client";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

type Profile = { name: string; bio: string | null; interests: string[] };
type ChatMessage = { senderId: string; text: string };

function conversationHistory(me: Profile, them: Profile, messages: ChatMessage[]): string {
  return [...messages]
    .reverse()
    .map((m) => `${m.senderId === "me" ? me.name : them.name}: ${m.text}`)
    .join("\n") || "No messages yet — conversation just started";
}

// Full prompt (Potion Plus)
function buildFullPrompt(me: Profile, them: Profile, messages: ChatMessage[]): string {
  return `You are a private, empathetic dating coach. Your advice is shown ONLY to the user — never sent automatically, never seen by their match.

MY PROFILE
Name: ${me.name}
Bio: ${me.bio ?? "No bio"}
Interests: ${me.interests.join(", ") || "None listed"}

THEIR PROFILE
Name: ${them.name}
Bio: ${them.bio ?? "No bio"}
Interests: ${them.interests.join(", ") || "None listed"}

RECENT CONVERSATION (oldest first)
${conversationHistory(me, them, messages)}

Provide personalised coaching:

1. TOPICS — three specific, ready-to-ask questions drawn from their actual interests and bio. Natural, not scripted.
2. TIMING — honest advice on whether now is the right moment to ask them out. Reference the conversation tone.
3. DATE IDEAS — three ideas tailored to their shared interests, each with a brief reason.

Return ONLY valid JSON, no markdown:
{
  "topics": ["question 1", "question 2", "question 3"],
  "askOutAdvice": "one direct paragraph",
  "dateIdeas": ["idea 1 — reason", "idea 2 — reason", "idea 3 — reason"]
}`;
}

// Basic prompt (Free tier) — topics only, cheaper call
function buildBasicPrompt(me: Profile, them: Profile, messages: ChatMessage[]): string {
  return `You are a private dating coach. Generate three specific, ready-to-ask conversation openers for ${me.name} to use with ${them.name}.

THEIR PROFILE
Bio: ${them.bio ?? "No bio"}
Interests: ${them.interests.join(", ") || "None listed"}

RECENT CONVERSATION (oldest first)
${conversationHistory(me, them, messages)}

Draw directly from their interests and bio. Make questions feel natural, not generic.

Return ONLY a valid JSON array of three strings, no markdown:
["question 1", "question 2", "question 3"]`;
}

function parseFullResponse(text: string): {
  topics: string[];
  askOutAdvice: string;
  dateIdeas: string[];
} {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("No JSON object in Claude response");
  const parsed = JSON.parse(match[0]) as Record<string, unknown>;
  if (
    !Array.isArray(parsed.topics) ||
    typeof parsed.askOutAdvice !== "string" ||
    !Array.isArray(parsed.dateIdeas)
  ) {
    throw new Error("Unexpected shape in Claude response");
  }
  return {
    topics: (parsed.topics as string[]).slice(0, 3),
    askOutAdvice: parsed.askOutAdvice as string,
    dateIdeas: (parsed.dateIdeas as string[]).slice(0, 3),
  };
}

function parseBasicResponse(text: string): string[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("No JSON array in Claude response");
  const parsed = JSON.parse(match[0]) as unknown;
  if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
  return (parsed as string[]).slice(0, 3);
}

export default async function guruRoutes(app: FastifyInstance) {
  app.post("/:matchId", { onRequest: [app.authenticate] }, async (req, reply) => {
    const { matchId } = req.params as { matchId: string };
    const { userId } = req.user;

    const match = await app.prisma.match.findUnique({
      where: { id: matchId },
      select: { user1Id: true, user2Id: true, status: true },
    });

    if (!match) return reply.notFound("Match not found");

    const isParticipant = match.user1Id === userId || match.user2Id === userId;
    if (!isParticipant) return reply.forbidden("Not a participant in this match");

    if (match.status !== "CHAT_UNLOCKED") {
      return reply.badRequest("Chat must be unlocked to use Love Guru");
    }

    const otherId = match.user1Id === userId ? match.user2Id : match.user1Id;

    const [meUser, themUser, recentMsgs] = await Promise.all([
      app.prisma.user.findUnique({
        where: { id: userId },
        select: {
          premiumTier: true,
          profile: {
            select: {
              name: true,
              bio: true,
              interests: { select: { interest: { select: { name: true } } } },
            },
          },
        },
      }),
      app.prisma.user.findUnique({
        where: { id: otherId },
        select: {
          profile: {
            select: {
              name: true,
              bio: true,
              interests: { select: { interest: { select: { name: true } } } },
            },
          },
        },
      }),
      app.prisma.message.findMany({
        where: { matchId },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { senderId: true, text: true },
      }),
    ]);

    if (!meUser?.profile || !themUser?.profile) {
      return reply.internalServerError("Profile data unavailable");
    }

    const me: Profile = {
      name: meUser.profile.name,
      bio: meUser.profile.bio,
      interests: meUser.profile.interests.map((ui) => ui.interest.name),
    };
    const them: Profile = {
      name: themUser.profile.name,
      bio: themUser.profile.bio,
      interests: themUser.profile.interests.map((ui) => ui.interest.name),
    };
    const messages: ChatMessage[] = recentMsgs.map((m) => ({
      senderId: m.senderId === userId ? "me" : "them",
      text: m.text,
    }));

    const isPlus = meUser.premiumTier === PremiumTier.POTION_PLUS;

    try {
      if (isPlus) {
        const response = await anthropic.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1024,
          messages: [{ role: "user", content: buildFullPrompt(me, them, messages) }],
        });
        const rawText =
          response.content[0].type === "text" ? response.content[0].text : "";
        const full = parseFullResponse(rawText);
        return {
          data: { ...full, isBasic: false },
        };
      } else {
        const response = await anthropic.messages.create({
          model: "claude-sonnet-4-20250514",
          max_tokens: 512,
          messages: [{ role: "user", content: buildBasicPrompt(me, them, messages) }],
        });
        const rawText =
          response.content[0].type === "text" ? response.content[0].text : "";
        const topics = parseBasicResponse(rawText);
        return {
          data: {
            topics,
            askOutAdvice: null,
            dateIdeas: null,
            isBasic: true,
          },
        };
      }
    } catch (err) {
      app.log.error(err, "[LoveGuru] Claude call failed");
      return reply.internalServerError("Failed to generate suggestions — try again");
    }
  });
}

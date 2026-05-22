import type { PrismaClient } from "@prisma/client";
import type { Server } from "socket.io";
import { RAPID_FIRE } from "@potion/shared";

interface Question {
  id: string;
  text: string;
  order: number;
}

interface SessionState {
  sessionId: string;
  matchId: string;
  user1Id: string;
  user2Id: string;
  questions: Question[];
  currentIndex: number;
  // questionId → userId → answer
  answers: Map<string, Map<string, string>>;
  joinedUsers: Set<string>;
  timer: ReturnType<typeof setTimeout> | null;
}

// In-memory store — suitable for single-server MVP
// For multi-server: migrate to Redis pub/sub
const sessions = new Map<string, SessionState>();

export function getSession(sessionId: string): SessionState | undefined {
  return sessions.get(sessionId);
}

export async function joinSession(
  sessionId: string,
  userId: string,
  prisma: PrismaClient,
  io: Server
): Promise<void> {
  let state = sessions.get(sessionId);

  if (!state) {
    // First join — hydrate from DB
    const session = await prisma.rapidFireSession.findUnique({
      where: { id: sessionId },
      include: {
        match: true,
        questions: { orderBy: { order: "asc" } },
      },
    });

    if (!session || session.status === "EXPIRED" || session.status === "COMPLETED") {
      io.to(`user:${userId}`).emit("rapidfire:error", { message: "Session unavailable" });
      return;
    }

    state = {
      sessionId,
      matchId: session.matchId,
      user1Id: session.match.user1Id,
      user2Id: session.match.user2Id,
      questions: session.questions,
      currentIndex: 0,
      answers: new Map(),
      joinedUsers: new Set(),
      timer: null,
    };
    sessions.set(sessionId, state);
  }

  state.joinedUsers.add(userId);
  io.to(`user:${userId}`).emit("rapidfire:waiting", {
    sessionId,
    joinedCount: state.joinedUsers.size,
  });

  // Both users joined — start the game
  if (state.joinedUsers.size >= 2 && state.questions.length > 0) {
    sendQuestion(state, io);
  }
}

function sendQuestion(state: SessionState, io: Server) {
  const question = state.questions[state.currentIndex];
  if (!question) return;

  // Clear any pending timer from previous question
  if (state.timer) clearTimeout(state.timer);

  io.to(`user:${state.user1Id}`).emit("rapidfire:question", {
    sessionId: state.sessionId,
    question: { id: question.id, text: question.text },
    index: state.currentIndex,
    total: state.questions.length,
    timeLimit: RAPID_FIRE.TIMER_SECONDS,
  });
  io.to(`user:${state.user2Id}`).emit("rapidfire:question", {
    sessionId: state.sessionId,
    question: { id: question.id, text: question.text },
    index: state.currentIndex,
    total: state.questions.length,
    timeLimit: RAPID_FIRE.TIMER_SECONDS,
  });

  // Auto-advance after timer expires (fill missing answers with empty string)
  state.timer = setTimeout(() => {
    autoAdvance(state, question.id, io);
  }, (RAPID_FIRE.TIMER_SECONDS + 1) * 1000); // +1s buffer for network latency
}

function autoAdvance(state: SessionState, questionId: string, io: Server) {
  const qAnswers = state.answers.get(questionId) ?? new Map();
  if (!qAnswers.has(state.user1Id)) qAnswers.set(state.user1Id, "");
  if (!qAnswers.has(state.user2Id)) qAnswers.set(state.user2Id, "");
  state.answers.set(questionId, qAnswers);
  checkAdvance(state, questionId, io);
}

export async function submitAnswer(
  sessionId: string,
  userId: string,
  questionId: string,
  answer: string,
  prisma: PrismaClient,
  io: Server
): Promise<void> {
  const state = sessions.get(sessionId);
  if (!state) return;

  const currentQuestion = state.questions[state.currentIndex];
  if (!currentQuestion || currentQuestion.id !== questionId) return;
  if (!state.joinedUsers.has(userId)) return;

  // Save to in-memory
  let qAnswers = state.answers.get(questionId);
  if (!qAnswers) {
    qAnswers = new Map();
    state.answers.set(questionId, qAnswers);
  }
  if (qAnswers.has(userId)) return; // already answered

  qAnswers.set(userId, answer.slice(0, 280));

  // Persist to DB asynchronously (don't await — don't block the game loop)
  prisma.rapidFireAnswer
    .create({
      data: { sessionId, questionId, userId, answer: answer.slice(0, 280) },
    })
    .catch(console.error);

  // Acknowledge to the answering user
  io.to(`user:${userId}`).emit("rapidfire:answer_saved", { questionId });

  checkAdvance(state, questionId, io);
}

function checkAdvance(state: SessionState, questionId: string, io: Server) {
  const qAnswers = state.answers.get(questionId);
  if (!qAnswers) return;

  const bothAnswered =
    qAnswers.has(state.user1Id) && qAnswers.has(state.user2Id);

  if (!bothAnswered) return;

  // Clear the auto-advance timer since both answered
  if (state.timer) {
    clearTimeout(state.timer);
    state.timer = null;
  }

  state.currentIndex++;

  if (state.currentIndex < state.questions.length) {
    // Brief pause before next question
    setTimeout(() => sendQuestion(state, io), 1500);
  } else {
    // All questions done — build full answer set and send to both users
    finishGame(state, io);
  }
}

function finishGame(state: SessionState, io: Server) {
  const summary = state.questions.map((q) => {
    const qAnswers = state.answers.get(q.id) ?? new Map();
    return {
      questionId: q.id,
      text: q.text,
      user1Answer: qAnswers.get(state.user1Id) ?? "",
      user2Answer: qAnswers.get(state.user2Id) ?? "",
    };
  });

  // Send personalised view to each user (they know who is "me" vs "them")
  io.to(`user:${state.user1Id}`).emit("rapidfire:vote_phase", {
    sessionId: state.sessionId,
    summary,
    myUserId: state.user1Id,
    otherUserId: state.user2Id,
  });
  io.to(`user:${state.user2Id}`).emit("rapidfire:vote_phase", {
    sessionId: state.sessionId,
    summary,
    myUserId: state.user2Id,
    otherUserId: state.user1Id,
  });
}

// Tracks votes in memory until both cast
const pendingVotes = new Map<string, Map<string, boolean>>();

export async function submitVote(
  sessionId: string,
  userId: string,
  vote: boolean,
  prisma: PrismaClient,
  io: Server
): Promise<void> {
  const state = sessions.get(sessionId);
  if (!state) return;

  let votes = pendingVotes.get(sessionId);
  if (!votes) {
    votes = new Map();
    pendingVotes.set(sessionId, votes);
  }
  votes.set(userId, vote);

  // Persist vote to DB
  const field =
    userId === state.user1Id ? { user1Vote: vote } : { user2Vote: vote };
  await prisma.rapidFireSession.update({
    where: { id: sessionId },
    data: { ...field, votedAt: new Date() },
  });

  if (votes.size < 2) {
    // Waiting for the other user's vote
    io.to(`user:${userId}`).emit("rapidfire:vote_saved");
    return;
  }

  // Both voted — compute result
  const u1Vote = votes.get(state.user1Id) ?? false;
  const u2Vote = votes.get(state.user2Id) ?? false;
  const chatUnlocked = u1Vote && u2Vote;

  await prisma.$transaction([
    prisma.rapidFireSession.update({
      where: { id: sessionId },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        user1Vote: u1Vote,
        user2Vote: u2Vote,
      },
    }),
    prisma.match.update({
      where: { id: state.matchId },
      data: {
        status: chatUnlocked ? "CHAT_UNLOCKED" : "REJECTED",
        chatUnlockedAt: chatUnlocked ? new Date() : null,
      },
    }),
  ]);

  const result = {
    sessionId,
    chatUnlocked,
    user1Vote: u1Vote,
    user2Vote: u2Vote,
  };

  io.to(`user:${state.user1Id}`).emit("rapidfire:result", result);
  io.to(`user:${state.user2Id}`).emit("rapidfire:result", result);

  // Cleanup
  sessions.delete(sessionId);
  pendingVotes.delete(sessionId);
}

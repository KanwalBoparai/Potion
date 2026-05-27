import { useEffect, useRef, useState } from "react";
import { getSocket } from "@/services/socket";

export type GamePhase =
  | "connecting"
  | "waiting"
  | "question"
  | "answer_saved"
  | "vote_phase"
  | "vote_saved"
  | "result";

export interface Question {
  id: string;
  text: string;
}

export interface AnswerRow {
  questionId: string;
  text: string;
  user1Answer: string;
  user2Answer: string;
}

export interface GameResult {
  chatUnlocked: boolean;
  user1Vote: boolean;
  user2Vote: boolean;
}

export function useRapidFire(sessionId: string, myUserId: string) {
  const [phase, setPhase] = useState<GamePhase>("connecting");
  const [joinedCount, setJoinedCount] = useState(0);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [timeLimit, setTimeLimit] = useState(15);
  const [summary, setSummary] = useState<AnswerRow[]>([]);
  const [otherUserId, setOtherUserId] = useState<string>("");
  const [result, setResult] = useState<GameResult | null>(null);

  useEffect(() => {
    const socket = getSocket();

    socket.on("rapidfire:waiting", (data: { joinedCount: number }) => {
      setJoinedCount(data.joinedCount);
      setPhase("waiting");
    });

    socket.on(
      "rapidfire:question",
      (data: {
        question: Question;
        index: number;
        total: number;
        timeLimit: number;
      }) => {
        setCurrentQuestion(data.question);
        setQuestionIndex(data.index);
        setTotalQuestions(data.total);
        setTimeLimit(data.timeLimit);
        setPhase("question");
      }
    );

    socket.on("rapidfire:answer_saved", () => {
      setPhase("answer_saved");
    });

    socket.on(
      "rapidfire:vote_phase",
      (data: { summary: AnswerRow[]; myUserId: string; otherUserId: string }) => {
        setSummary(data.summary);
        setOtherUserId(data.otherUserId);
        setPhase("vote_phase");
      }
    );

    socket.on("rapidfire:vote_saved", () => {
      setPhase("vote_saved");
    });

    socket.on("rapidfire:result", (data: GameResult) => {
      setResult(data);
      setPhase("result");
    });

    socket.on("rapidfire:error", (data: { message: string }) => {
      console.warn("[RapidFire] error:", data.message);
    });

    // Join the session
    socket.emit("rapidfire:join", { sessionId });

    return () => {
      socket.off("rapidfire:waiting");
      socket.off("rapidfire:question");
      socket.off("rapidfire:answer_saved");
      socket.off("rapidfire:vote_phase");
      socket.off("rapidfire:vote_saved");
      socket.off("rapidfire:result");
      socket.off("rapidfire:error");
    };
  }, [sessionId]);

  const submitAnswer = (questionId: string, answer: string) => {
    const socket = getSocket();
    socket.emit("rapidfire:answer", { sessionId, questionId, answer });
  };

  const submitVote = (vote: boolean) => {
    const socket = getSocket();
    socket.emit("rapidfire:vote", { sessionId, vote });
  };

  return {
    phase,
    joinedCount,
    currentQuestion,
    questionIndex,
    totalQuestions,
    timeLimit,
    summary,
    otherUserId,
    result,
    submitAnswer,
    submitVote,
  };
}

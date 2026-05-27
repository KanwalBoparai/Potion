import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "@/services/socket";

export interface Message {
  id: string;
  matchId: string;
  senderId: string;
  text: string;
  readAt: string | null;
  createdAt: string;
  pending?: boolean;
  tempId?: string;
}

const TYPING_DEBOUNCE_MS = 2_000;

export function useChat(matchId: string, myUserId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    const socket = getSocket();

    // Confirmed delivery from server (our own sent message)
    socket.on(
      "message:confirmed",
      ({ tempId, message }: { tempId: string; message: Message }) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.tempId === tempId ? { ...message, pending: false } : m
          )
        );
      }
    );

    // Incoming message from other user
    socket.on("message:received", ({ message }: { message: Message }) => {
      if (message.matchId !== matchId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === message.id)) return prev;
        return [message, ...prev];
      });
      // Auto-mark as read since we're in the conversation
      socket.emit("message:read", { matchId });
    });

    // Read receipt — update all messages we sent
    socket.on(
      "message:read",
      ({ matchId: mid, readAt }: { matchId: string; readAt: string }) => {
        if (mid !== matchId) return;
        setMessages((prev) =>
          prev.map((m) =>
            m.senderId === myUserId && !m.readAt ? { ...m, readAt } : m
          )
        );
      }
    );

    // Typing indicators
    socket.on(
      "typing:start",
      ({ matchId: mid }: { matchId: string }) => {
        if (mid !== matchId) return;
        setIsOtherTyping(true);
      }
    );

    socket.on(
      "typing:stop",
      ({ matchId: mid }: { matchId: string }) => {
        if (mid !== matchId) return;
        setIsOtherTyping(false);
      }
    );

    // Mark messages as read when we open the chat
    socket.emit("message:read", { matchId });

    return () => {
      socket.off("message:confirmed");
      socket.off("message:received");
      socket.off("message:read");
      socket.off("typing:start");
      socket.off("typing:stop");
    };
  }, [matchId, myUserId]);

  const sendMessage = useCallback(
    (text: string) => {
      const socket = getSocket();
      const tempId = `tmp-${Date.now()}-${Math.random()}`;

      // Optimistic message
      const optimistic: Message = {
        id: tempId,
        matchId,
        senderId: myUserId,
        text,
        readAt: null,
        createdAt: new Date().toISOString(),
        pending: true,
        tempId,
      };
      setMessages((prev) => [optimistic, ...prev]);

      socket.emit("message:send", { matchId, text, tempId });

      // Stop typing indicator on send
      if (isTypingRef.current) {
        socket.emit("typing:stop", { matchId });
        isTypingRef.current = false;
      }
    },
    [matchId, myUserId]
  );

  const handleTyping = useCallback(() => {
    const socket = getSocket();

    if (!isTypingRef.current) {
      socket.emit("typing:start", { matchId });
      isTypingRef.current = true;
    }

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit("typing:stop", { matchId });
      isTypingRef.current = false;
    }, TYPING_DEBOUNCE_MS);
  }, [matchId]);

  const prependHistory = useCallback((history: Message[]) => {
    setMessages((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      return [...prev, ...history.filter((m) => !existingIds.has(m.id))];
    });
  }, []);

  return {
    messages,
    isOtherTyping,
    sendMessage,
    handleTyping,
    prependHistory,
  };
}

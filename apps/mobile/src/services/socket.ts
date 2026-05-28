import { io, Socket } from "socket.io-client";
import { useAuthStore } from "@/stores/authStore";
import type { SocketEvent } from "@potion/shared";

const SOCKET_URL =
  process.env.EXPO_PUBLIC_SOCKET_URL ?? "http://localhost:3000";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (socket?.connected) return socket;

  const { accessToken } = useAuthStore.getState();

  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    transports: ["websocket"],
    autoConnect: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5,
  });

  socket.on("connect", () => {
    console.log("[Socket] connected:", socket?.id);
  });

  socket.on("disconnect", (reason) => {
    console.log("[Socket] disconnected:", reason);
  });

  socket.on("connect_error", (err) => {
    console.warn("[Socket] connection error:", err.message);
  });

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}

export function emit(event: SocketEvent, data?: unknown) {
  getSocket().emit(event, data);
}

export function on<T>(event: SocketEvent, handler: (data: T) => void) {
  getSocket().on(event, handler);
  return () => getSocket().off(event, handler);
}

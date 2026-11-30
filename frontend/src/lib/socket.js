import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_API_URL
  .replace(/\/api\/?$/, "") || "http://localhost:5050";

export const socket = io(SOCKET_URL, {
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
});

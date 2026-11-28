
import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "http";
import { handleRFID } from "./services/rfidHandler.js";

import profileRoutes from "./routes/profileRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import bookRoutes from "./routes/bookRoutes.js";
import borrowRoutes from "./routes/borrowRoutes.js";

import { initSocket } from "./sockets/socket.js";
import {
  startRFIDScanner,
  startScanning,
} from "./services/rfidScanning.js";

const app = express();
const server = createServer(app);

const PORT = process.env.PORT || 5050;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

// ================= MIDDLEWARE =================

app.use(cors({
  origin: FRONTEND_URL,
}));

app.set("etag", false);
app.use(express.json());

// ================= HEALTH CHECK =================

app.get("/api/health", (req, res) => {
  res.json({
    message: "Smart Library API is running!",
  });
});

// ================= ROUTES =================

app.use("/api/profiles", profileRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/borrow", borrowRoutes);

// ================= SOCKET.IO =================

const io = initSocket(server);

// ================= SERVER START =================

server.listen(PORT, () => {
  console.log(`Smart Library API running on port ${PORT}`);

startRFIDScanner(async (uid) => {
  console.log("RFID UID received:", uid);

  const result = await handleRFID(uid);

  // Ignore duplicate scans.
  if (result.ignored) return;

  console.log("RFID Result:", result.type);

  io.emit("rfid-result", result);
});

startScanning();
});
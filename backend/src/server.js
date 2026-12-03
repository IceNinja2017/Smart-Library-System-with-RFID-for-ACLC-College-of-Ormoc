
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

let rfidReaderConnected = false;

io.on("connection", (socket) => {
  // Send the current physical RFID reader status.
  socket.emit("rfid-status", {
    connected: rfidReaderConnected,
  });

  // Allow the frontend to request the current status again.
  socket.on("get-rfid-status", () => {
    socket.emit("rfid-status", {
      connected: rfidReaderConnected,
    });
  });
});

// ================= SERVER START =================

server.listen(PORT, () => {
  console.log(`Smart Library API running on port ${PORT}`);

  startRFIDScanner(
    // Handle scanned RFID tags.
    async (uid) => {
      console.log("RFID UID received:", uid);

      const result = await handleRFID(uid);

      // Ignore duplicate scans.
      if (result.ignored) return;

      console.log("RFID Result:", result.type);

      io.emit("rfid-result", result);
    },

    // Handle physical RFID reader connection status.
    (connected) => {
      rfidReaderConnected = connected;

      console.log(
        connected
          ? "RFID reader is connected."
          : "RFID reader is disconnected."
      );

      io.emit("rfid-status", {
        connected: rfidReaderConnected,
      });
    }
  );

  startScanning();
});
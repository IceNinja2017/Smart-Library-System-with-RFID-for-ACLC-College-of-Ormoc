
import prisma from "../config/database.js";

const scannedTags = new Map();

const SCAN_COOLDOWN = 1500;

export const handleRFID = async (uid) => {
  try {
    if (typeof uid !== "string" || !uid.trim()) {
      return {
        success: false,
        type: "INVALID_UID",
        message: "Invalid RFID tag.",
      };
    }

    const rfidTag = uid.trim();
    const now = Date.now();

    // Prevent duplicate scans.
    const lastScanned = scannedTags.get(rfidTag);

    if (lastScanned && now - lastScanned < SCAN_COOLDOWN) {
      return {
        success: false,
        type: "DUPLICATE_SCAN",
        ignored: true,
      };
    }

    scannedTags.set(rfidTag, now);

    // Find physical book copy.
    const copy = await prisma.bookCopy.findUnique({
      where: { rfidTag },
      include: {
        book: true,
        borrowTransactions: {
          where: {
            returnedAt: null,
          },
          orderBy: {
            borrowedAt: "desc",
          },
          take: 1,
        },
      },
    });

    if (!copy) {
      return {
        success: false,
        type: "BOOK_COPY_NOT_FOUND",
        message: "No book copy is registered with this RFID tag.",
        uid: rfidTag,
      };
    }

    // Check copy condition.
    if (copy.status === "MISSING") {
      return {
        success: false,
        type: "COPY_MISSING",
        message: "This book copy is marked as missing.",
        copy,
      };
    }

    if (copy.status === "DAMAGED") {
      return {
        success: false,
        type: "COPY_DAMAGED",
        message: "This book copy is marked as damaged.",
        copy,
      };
    }

    // Check active borrowing transaction.
    const activeBorrow = copy.borrowTransactions[0];

    if (activeBorrow) {
      return {
        success: true,
        type: "COPY_BORROWED",
        message: "This book copy currently has an active borrowing transaction.",
        copy,
        transaction: activeBorrow,
      };
    }

    // Check availability.
    if (!copy.available) {
      return {
        success: false,
        type: "COPY_UNAVAILABLE",
        message: "This book copy is currently unavailable.",
        copy,
      };
    }

    return {
      success: true,
      type: "COPY_AVAILABLE",
      message: "Book copy is available for borrowing.",
      copy,
    };

  } catch (error) {
    console.error("RFID handler error:", error);

    return {
      success: false,
      type: "RFID_HANDLER_ERROR",
      message: "An error occurred while processing the RFID tag.",
    };
  }
};
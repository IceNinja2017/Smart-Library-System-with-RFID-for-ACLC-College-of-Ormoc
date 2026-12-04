
import prisma from "../config/database.js";

const STUDENT_BORROW_LIMIT = 3;
const FINE_PER_DAY = 5;
const LIBRARY_TIME_ZONE = "Asia/Manila";

// ================= HELPER FUNCTIONS =================
const getCalendarDay = (date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LIBRARY_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day)
  );
};

// ===============================================

// ================= BORROW BOOK =================

export const borrowBook = async (req, res) => {
  try {
    const { profileId, bookCopyId, dueDate } = req.body;

    if (!profileId || !bookCopyId || !dueDate) {
      return res.status(400).json({
        message: "Profile, book copy, and due date are required.",
      });
    }

    const parsedDueDate = new Date(dueDate);

    if (
      Number.isNaN(parsedDueDate.getTime()) ||
      parsedDueDate <= new Date()
    ) {
      return res.status(400).json({
        message: "Due date must be a valid future date.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Find member.
      const profile = await tx.profile.findUnique({
        where: { id: profileId },
      });

      if (!profile) {
        throw new Error("PROFILE_NOT_FOUND");
      }

      if (profile.approvalStatus !== "APPROVED") {
        throw new Error("PROFILE_NOT_APPROVED");
      }

      if (!["STUDENT", "TEACHER"].includes(profile.role)) {
        throw new Error("INVALID_MEMBER_ROLE");
     }

      // Find physical book copy.
      const copy = await tx.bookCopy.findUnique({
        where: { id: bookCopyId },
        include: { book: true },
      });

      if (!copy) {
        throw new Error("BOOK_COPY_NOT_FOUND");
      }

      if (copy.status !== "GOOD") {
        throw new Error("COPY_NOT_IN_GOOD_CONDITION");
      }

      if (!copy.available) {
        throw new Error("COPY_NOT_AVAILABLE");
      }

      // Get member's active transactions.
      const activeTransactions = await tx.borrowTransaction.findMany({
        where: {
          profileId,
          returnedAt: null,
        },
      });

      // Student borrowing restrictions.
      if (profile.role === "STUDENT") {
        const overdueBook = activeTransactions.some(
          (transaction) => transaction.dueDate < new Date()
        );

        if (overdueBook) {
          throw new Error("MEMBER_HAS_OVERDUE_BOOK");
        }

        if (activeTransactions.length >= STUDENT_BORROW_LIMIT) {
          throw new Error("STUDENT_BORROW_LIMIT_REACHED");
        }
      }

      // Create borrowing transaction.
      const transaction = await tx.borrowTransaction.create({
        data: {
          profileId,
          bookCopyId,
          dueDate: parsedDueDate,
          status: "BORROWED",
        },
        include: {
          profile: true,
          bookCopy: {
            include: { book: true },
          },
        },
      });

      // Mark physical copy unavailable.
      await tx.bookCopy.update({
        where: { id: bookCopyId },
        data: { available: false },
      });

      return transaction;
    });

    return res.status(201).json({
      message: "Book borrowed successfully.",
      transaction: result,
    });

  } catch (error) {
    console.error("Borrow book error:", error);

    const errors = {
      PROFILE_NOT_FOUND: [404, "Member not found."],
      BOOK_COPY_NOT_FOUND: [404, "Book copy not found."],
      COPY_NOT_IN_GOOD_CONDITION: [400, "Book copy is not in good condition."],
      COPY_NOT_AVAILABLE: [400, "Book copy is not available."],
      MEMBER_HAS_OVERDUE_BOOK: [400, "Member has an overdue book and cannot borrow another book."],
      STUDENT_BORROW_LIMIT_REACHED: [400, "Students can only borrow a maximum of 3 books."],
      PROFILE_NOT_APPROVED: [403, "This member's account has not been approved."],
      INVALID_MEMBER_ROLE: [403, "Only approved students and teachers can borrow books."],
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        message: knownError[1],
      });
    }

    return res.status(500).json({
      message: "Failed to process borrowing transaction.",
    });
  }
};


// ================= RETURN BOOK =================


export const returnBook = async (req, res) => {
  try {
    const { bookCopyId, returnedCondition } = req.body;

    if (!bookCopyId) {
      return res.status(400).json({
        message: "Book copy ID is required.",
      });
    }

    if (!returnedCondition) {
      return res.status(400).json({
        message: "Book condition is required.",
      });
    }

    if (!["GOOD", "DAMAGED"].includes(returnedCondition)) {
      return res.status(400).json({
        message: "Invalid returned book condition. Select GOOD or DAMAGED.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const copy = await tx.bookCopy.findUnique({
        where: { id: bookCopyId },
        include: { book: true },
      });

      if (!copy) {
        throw new Error("BOOK_COPY_NOT_FOUND");
      }

      const activeTransaction = await tx.borrowTransaction.findFirst({
        where: {
          bookCopyId,
          returnedAt: null,
        },
        orderBy: {
          borrowedAt: "desc",
        },
        include: {
          profile: true,
          bookCopy: {
            include: { book: true },
          },
        },
      });

      if (!activeTransaction) {
        throw new Error("NO_ACTIVE_BORROW");
      }

      // ================= CALCULATE FINE =================

      const returnedAt = new Date();

      const dueDay = getCalendarDay(activeTransaction.dueDate);
      const returnDay = getCalendarDay(returnedAt);

      const overdueDays = Math.max(
        0,
        Math.round(
          (returnDay - dueDay) / (1000 * 60 * 60 * 24)
        )
      );

      const fineAmount = overdueDays * FINE_PER_DAY;

      let fine = null;

      // ================= RECORD FINE =================

      if (fineAmount > 0) {
        fine = await tx.fine.create({
          data: {
            profileId: activeTransaction.profileId,
            transactionId: activeTransaction.id,
            amount: fineAmount,
          },
        });

        await tx.profile.update({
          where: {
            id: activeTransaction.profileId,
          },
          data: {
            outstandingBalance: {
              increment: fineAmount,
            },
          },
        });
      }

      // ================= UPDATE BORROW TRANSACTION =================

      const updatedTransaction = await tx.borrowTransaction.update({
        where: {
          id: activeTransaction.id,
        },
        data: {
          returnedAt,
          returnedCondition,
          status: "RETURNED",
        },
        include: {
          profile: true,
          bookCopy: {
            include: { book: true },
          },
        },
      });

      // ================= UPDATE BOOK COPY =================

      await tx.bookCopy.update({
        where: {
          id: bookCopyId,
        },
        data: {
          status: returnedCondition,
          available: returnedCondition === "GOOD",
        },
      });

      // ================= GET UPDATED BALANCE =================

      const profile = await tx.profile.findUnique({
        where: {
          id: activeTransaction.profileId,
        },
        select: {
          outstandingBalance: true,
        },
      });

      return {
        transaction: updatedTransaction,
        fine,
        overdueDays,
        fineAmount,
        outstandingBalance: profile.outstandingBalance,
      };
    });

    return res.status(200).json({
      message:
        returnedCondition === "DAMAGED"
          ? "Book returned and marked as damaged."
          : "Book returned successfully.",
      transaction: result.transaction,
      fine: result.fine,
      overdueDays: result.overdueDays,
      fineAmount: result.fineAmount,
      outstandingBalance: result.outstandingBalance,
    });

  } catch (error) {
    console.error("Return book error:", error);

    const errors = {
      BOOK_COPY_NOT_FOUND: [
        404,
        "Book copy not found.",
      ],
      NO_ACTIVE_BORROW: [
        400,
        "This book copy has no active borrowing transaction.",
      ],
    };

    const knownError = errors[error.message];

    if (knownError) {
      return res.status(knownError[0]).json({
        message: knownError[1],
      });
    }

    return res.status(500).json({
      message: "Failed to process book return.",
    });
  }
};


// ================= GET ACTIVE BORROW =================


export const getActiveBorrow = async (req, res) => {
  try {
    const { bookCopyId } = req.params;

    const transaction = await prisma.borrowTransaction.findFirst({
      where: {
        bookCopyId,
        returnedAt: null,
      },
      orderBy: {
        borrowedAt: "desc",
      },
      include: {
        profile: true,
        bookCopy: {
          include: { book: true },
        },
      },
    });

    if (!transaction) {
      return res.status(404).json({
        message: "No active borrowing transaction found.",
      });
    }

    const isOverdue = transaction.dueDate < new Date();

    return res.status(200).json({
      transaction: {
        ...transaction,
        isOverdue,
      },
    });

  } catch (error) {
    console.error("Get active borrow error:", error);

    return res.status(500).json({
      message: "Failed to retrieve active borrowing transaction.",
    });
  }
};


export const getOverdueBooks = async (req, res) => {
  try {
    const now = new Date();

    const transactions = await prisma.borrowTransaction.findMany({
      where: {
        returnedAt: null,
        dueDate: {
          lt: now,
        },
      },
      orderBy: {
        dueDate: "asc",
      },
      include: {
        profile: true,
        bookCopy: {
          include: {
            book: true,
          },
        },
      },
    });

    const overdueBooks = transactions.map((transaction) => ({
      ...transaction,
      isOverdue: true,
      overdueDays: Math.max(
        1,
        Math.ceil(
          (now.getTime() - transaction.dueDate.getTime()) /
            (1000 * 60 * 60 * 24)
        )
      ),
    }));

    return res.status(200).json({
      message: "Overdue books retrieved successfully.",
      total: overdueBooks.length,
      overdueBooks,
    });

  } catch (error) {
    console.error("Get overdue books error:", error);

    return res.status(500).json({
      message: "Failed to retrieve overdue books.",
    });
  }
};

export const getReturnedBooks = async (req, res) => {
  try {
    const transactions = await prisma.borrowTransaction.findMany({
      where: {
        returnedAt: {
          not: null,
        },
        status: "RETURNED",
      },
      orderBy: {
        returnedAt: "desc",
      },
      include: {
        profile: true,
        bookCopy: {
          include: {
            book: true,
          },
        },
      },
    });

    return res.status(200).json({
      message: "Returned books retrieved successfully.",
      total: transactions.length,
      returnedBooks: transactions,
    });

  } catch (error) {
    console.error("Get returned books error:", error);

    return res.status(500).json({
      message: "Failed to retrieve returned books.",
    });
  }
};

export const getDashboardSummary = async (req, res) => {
  try {
    const now = new Date()

    const [currentlyBorrowed, overdueLoans, transactions] =
      await Promise.all([
        prisma.borrowTransaction.count({
          where: {
            returnedAt: null,
          },
        }),

        prisma.borrowTransaction.count({
          where: {
            returnedAt: null,
            dueDate: {
              lt: now,
            },
          },
        }),

        prisma.borrowTransaction.findMany({
          take: 8,
          orderBy: {
            updatedAt: 'desc',
          },
          select: {
            id: true,
            borrowedAt: true,
            returnedAt: true,
            dueDate: true,
            profile: {
              select: {
                fullName: true,
              },
            },
            bookCopy: {
              select: {
                book: {
                  select: {
                    title: true,
                  },
                },
              },
            },
          },
        }),
      ])

    const recentActivity = transactions.map((transaction) => ({
      id: transaction.id,
      member: transaction.profile.fullName,
      book: transaction.bookCopy.book.title,
      action: transaction.returnedAt
        ? 'Returned a book'
        : 'Borrowed a book',
      status: transaction.returnedAt ? 'Returned' : 'Borrowed',
      date: transaction.returnedAt || transaction.borrowedAt,
    }))

    return res.status(200).json({
      currentlyBorrowed,
      overdueLoans,
      recentActivity,
    })
  } catch (error) {
    console.error('Get dashboard summary error:', error)

    return res.status(500).json({
      message: 'Failed to load dashboard summary.',
    })
  }
}


export const getAllTransactions = async (req, res) => {
  try {
    const now = new Date();

    const transactions = await prisma.borrowTransaction.findMany({
      orderBy: {
        borrowedAt: "desc",
      },
      include: {
        profile: {
          select: {
            id: true,
            fullName: true,
            usn: true,
            role: true,
          },
        },
        bookCopy: {
          select: {
            id: true,
            rfidTag: true,
            status: true,
            book: {
              select: {
                id: true,
                title: true,
                author: true,
                isbn: true,
              },
            },
          },
        },
        fines: true,
      },
    });

    const formattedTransactions = transactions.map((transaction) => {
      const isOverdue =
        !transaction.returnedAt &&
        transaction.dueDate < now;

      return {
        ...transaction,
        isOverdue,
        displayStatus: transaction.returnedAt
          ? "RETURNED"
          : isOverdue
            ? "OVERDUE"
            : "BORROWED",
      };
    });

    return res.status(200).json({
      message: "Transactions retrieved successfully.",
      total: formattedTransactions.length,
      transactions: formattedTransactions,
    });
  } catch (error) {
    console.error("Get all transactions error:", error);

    return res.status(500).json({
      message: "Failed to retrieve transactions.",
    });
  }
};

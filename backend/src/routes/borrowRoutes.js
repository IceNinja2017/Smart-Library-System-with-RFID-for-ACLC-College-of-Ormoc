
import express from "express";

import {
  borrowBook,
  returnBook,
  getActiveBorrow,
  getOverdueBooks,
  getReturnedBooks,
  getDashboardSummary,
  getAllTransactions,
} from "../controllers/borrowController.js";

const router = express.Router();

router.post("/borrow", borrowBook);
router.post("/return", returnBook);

router.get("/active/:bookCopyId", getActiveBorrow);
router.get("/overdue", getOverdueBooks);
router.get("/returned", getReturnedBooks);
router.get("/dashboard-summary", getDashboardSummary);
router.get("/transactions", getAllTransactions);

export default router;

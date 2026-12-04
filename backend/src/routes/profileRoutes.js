
import express from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import {
  completeProfile,
  getMyProfile,
  getPendingProfiles,
  approveProfile,
  rejectProfile,
  getApprovedMembers,
  getMemberTransactionHistory,
  clearMemberFines,
} from "../controllers/profileController.js";

const router = express.Router();

router.post("/complete", requireAuth, completeProfile);
router.get("/me", requireAuth, getMyProfile);
router.get("/members",requireAuth ,requireAdmin ,getApprovedMembers);
router.get('/pending', requireAuth, requireAdmin, getPendingProfiles);
router.get('/:profileId/transactions', requireAuth, requireAdmin, getMemberTransactionHistory);
router.patch('/:id/approve', requireAuth, requireAdmin, approveProfile);
router.patch('/:id/reject', requireAuth, requireAdmin, rejectProfile);
router.patch('/:profileId/clear-fines', requireAuth, requireAdmin, clearMemberFines);

export default router;
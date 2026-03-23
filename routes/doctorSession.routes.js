// doctorSession.routes.js - PERMANENT DATA STORAGE VERSION
import express from "express";
import {
  generateQR,
  scanQR,
  getSession,
  addSessionNotes,
  endSession,
  expireOldSessions,
  getSessionHistory,
  getPatientSessions,
  getActiveSessions,
  bulkExpireSessions
} from "../controllers/doctorSession.controller.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// Doctor generates QR code
router.post("/generate-qr", authMiddleware, generateQR);

// Patient scans QR code
router.post("/scan-qr", authMiddleware, scanQR);

// Get session by ID
router.get("/session/:sessionId", authMiddleware, getSession);

// Add session notes (stores permanently)
router.post("/session/:sessionId/notes", authMiddleware, addSessionNotes);

// End session (keeps data permanently)
router.post("/session/end", authMiddleware, endSession);

// Expire old sessions (updates status only, keeps data)
router.post("/sessions/expire-old", authMiddleware, expireOldSessions);

// Get session history (returns all historical data)
router.get("/sessions/history", authMiddleware, getSessionHistory);

// Get active sessions
router.get("/sessions/active", authMiddleware, getActiveSessions);

// Get specific patient's sessions (permanent data)
router.get("/patient-sessions/:patientId", authMiddleware, getPatientSessions);

// Bulk expire sessions (admin/background job)
router.post("/sessions/bulk-expire", authMiddleware, bulkExpireSessions);

export default router;
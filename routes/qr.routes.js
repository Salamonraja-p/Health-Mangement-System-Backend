// qr.routes.js
import express from "express";
import auth from "../middleware/auth.js";
import { getQRInfo, regenerateQR, requestAccess, approveAccess } from "../controllers/qr.controller.js";

const router = express.Router();

// Public routes (no authentication required)
router.get("/view/:qrId", getQRInfo);
router.post("/request-access/:qrId", requestAccess);
router.get("/approve/:requestId", approveAccess); // ✅ FIXED: This matches the email link

// Private routes (require authentication)
router.post("/regenerate/:userId", auth, regenerateQR);

export default router;
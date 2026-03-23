// server/routes/ai.routes.js
import express from "express";
import authMiddleware from "../middleware/auth.js";
import { chat } from "../controllers/ai.controller.js";

const router = express.Router();

// ✅ Protect AI chat route with authentication
router.post("/chat", authMiddleware, chat);

export default router;

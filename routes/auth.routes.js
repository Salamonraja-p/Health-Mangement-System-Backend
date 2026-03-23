// auth.routes.js
import express from "express";
import {
  register,
  login,
  forgotPassword,
  resetPassword,
  verifyToken,
  changePassword
} from "../controllers/auth.controller.js";
import authMiddleware from "../middleware/auth.js";
import { getUserById } from "../controllers/auth.controller.js";

const router = express.Router();

/* ===== AUTHENTICATION ROUTES ===== */
router.post("/register", register);
router.post("/login", login);

/* ===== PASSWORD MANAGEMENT ===== */
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.post("/change-password", authMiddleware, changePassword);

/* ===== TOKEN VERIFICATION ===== */
router.get("/verify", verifyToken);
router.get("/user/:id", getUserById);
export default router;
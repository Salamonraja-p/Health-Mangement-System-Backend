// server/routes/medications.routes.js
import express from "express";
import {
  addMedication,
  getMedications,
  updateMedication,
  deleteMedication,
} from "../controllers/medications.controller.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// ✅ Get all medications for logged-in user
router.get("/", authMiddleware, getMedications);

// ✅ Add new medication
router.post("/", authMiddleware, addMedication);

// ✅ Update medication
router.put("/:id", authMiddleware, updateMedication);

// ✅ Delete medication
router.delete("/:id", authMiddleware, deleteMedication);

export default router;

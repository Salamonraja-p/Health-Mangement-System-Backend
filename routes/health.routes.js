//health.routes.js
import express from "express";
import authMiddleware from "../middleware/auth.js";
import upload, { handleUploadError } from "../middleware/upload.js";
import { 
  addRecord, 
  getRecords, 
  getRecord, 
  updateRecord, 
  deleteRecord, 
  getStats,
  getRecordsWithOCR
} from "../controllers/health.controller.js";

const router = express.Router();

router.get("/", authMiddleware, getRecords);
router.get("/stats", authMiddleware, getStats);
router.get("/:id", authMiddleware, getRecord);
router.get("/ocr/processed", authMiddleware, getRecordsWithOCR);

router.post("/", authMiddleware, upload.single("file"), handleUploadError, addRecord);
router.put("/:id", authMiddleware, upload.single("file"), handleUploadError, updateRecord);
router.delete("/:id", authMiddleware, deleteRecord);

export default router;

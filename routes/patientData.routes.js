// routes/patientData.routes.js
import express from "express";
import {
  getPatientHealthRecords,
  getPatientMedications,
  getPatientProfile,
  addPatientHealthRecord,
  addPatientMedication
} from "../controllers/patientData.controller.js";
import authMiddleware from "../middleware/auth.js";
import upload, { handleUploadError } from "../middleware/upload.js";

const router = express.Router();

router.get("/:patientId/health-records", authMiddleware, getPatientHealthRecords);
router.get("/:patientId/medications", authMiddleware, getPatientMedications);
router.get("/:patientId/profile", authMiddleware, getPatientProfile);

router.post("/:patientId/health-records", authMiddleware, upload.single("file"), handleUploadError, addPatientHealthRecord);
router.post("/:patientId/medications", authMiddleware, addPatientMedication);

export default router;
// server/routes/doctorProfile.routes.js
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { 
  saveDoctorProfile, 
  getDoctorProfile, 
  deleteDoctorProfileImage 
} from "../controllers/doctorProfile.controller.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// Multer configuration for doctor profile images
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadDir = "uploads/doctors";
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, req.user.id + "-" + uniqueSuffix + path.extname(file.originalname));
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const fileTypes = /jpeg|jpg|png|gif|webp/;
    const extname = fileTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = fileTypes.test(file.mimetype);
    
    if (extname && mimetype) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
});

// Routes
router.post("/save", authMiddleware, upload.single("profileImage"), saveDoctorProfile);
router.get("/me", authMiddleware, getDoctorProfile);
router.delete("/image", authMiddleware, deleteDoctorProfileImage);

export default router;
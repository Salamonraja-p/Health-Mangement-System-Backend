//profile.routes.js
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { 
  saveProfile, 
  getProfile, 
  deleteProfileImage 
} from "../controllers/profile.controller.js";
import authMiddleware from "../middleware/auth.js";
import { getProfileById } from "../controllers/profile.controller.js";
const router = express.Router();

// ===== Multer Configuration =====
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const uploadDir = "uploads/profiles";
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
      // Pass error to Express error handler instead of throwing
      cb(new Error('Only JPEG, JPG, PNG, GIF, and WEBP images are allowed!'));
    }
  },
});

// Error handling middleware for Multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File too large. Maximum size is 5MB.'
      });
    }
  } else if (error.message.includes('Only image files are allowed')) {
    return res.status(400).json({
      success: false,
      message: 'Only JPEG, JPG, PNG, GIF, and WEBP images are allowed!'
    });
  }
  
  // For other errors
  return res.status(500).json({
    success: false,
    message: 'File upload error'
  });
};

// ===== Routes =====
// Save or update profile (with image upload)
router.post("/save", authMiddleware, upload.single("profileImage"), handleMulterError, saveProfile);
// ===== Routes =====
// Save or update profile (with image upload)
router.post("/save", authMiddleware, upload.single("profileImage"), saveProfile);

// Get logged-in user's profile
router.get("/me", authMiddleware, getProfile);

// Delete profile image
router.delete("/image", authMiddleware, deleteProfileImage);

router.get("/:id", authMiddleware, getProfileById);
export default router;
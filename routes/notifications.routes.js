// routes/ getNotifications.routes.js
import express from "express";
import { 
  getNotifications, 
  markAllRead, 
  markAsRead, 
  deleteNotification, 
  deleteAllNotifications 
} from "../controllers/notifications.controller.js";
import authMiddleware from "../middleware/auth.js";

const router = express.Router();

// Get latest notifications
router.get("/", authMiddleware, getNotifications);

// Mark all as read
router.patch("/read-all", authMiddleware, markAllRead);

// Mark one as read - MAKE SURE THIS IS PATCH
router.patch("/:id/read", authMiddleware, markAsRead);

// Delete one
router.delete("/:id", authMiddleware, deleteNotification);

// Delete all
router.delete("/", authMiddleware, deleteAllNotifications);

export default router;
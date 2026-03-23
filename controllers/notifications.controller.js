import Notification from "../models/Notification.js";
import mongoose from "mongoose";

export const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("medication", "name dosage frequency");

    const total = await Notification.countDocuments({ userId });
    const unreadCount = await Notification.countDocuments({ 
      userId, 
      read: false 
    });

    res.json({ 
      success: true, 
      notifications, 
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error("❌ Get notifications error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch notifications" 
    });
  }
};

export const getRecentNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = parseInt(req.query.limit) || 10;

    const notifications = await Notification.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate("medication", "name dosage frequency");

    const unreadCount = await Notification.countDocuments({ 
      userId, 
      read: false 
    });

    res.json({ 
      success: true, 
      notifications, 
      unreadCount
    });
  } catch (err) {
    console.error("❌ Get recent notifications error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch recent notifications" 
    });
  }
};

export const markAllRead = async (req, res) => {
  try {
    const userId = req.user.id;
    
    await Notification.updateMany(
      { userId, read: false },
      { $set: { read: true } }
    );

    // Get updated unread count
    const unreadCount = await Notification.countDocuments({ 
      userId, 
      read: false 
    });

    res.json({ 
      success: true, 
      message: "All notifications marked as read",
      unreadCount // Return the updated unread count
    });
  } catch (err) {
    console.error("❌ Mark all read error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to mark notifications as read" 
    });
  }
};

export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    console.log(`📋 Mark as read request: notificationId=${id}, userId=${userId}`);

    // Validate ID format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid notification ID format" 
      });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, userId },
      { $set: { read: true } },
      { new: true }
    );

    console.log(`🔍 Found notification:`, notification);

    if (!notification) {
      return res.status(404).json({ 
        success: false, 
        message: "Notification not found or doesn't belong to user" 
      });
    }

    // Get updated unread count
    const unreadCount = await Notification.countDocuments({ 
      userId, 
      read: false 
    });

    res.json({ 
      success: true, 
      message: "Notification marked as read",
      notification,
      unreadCount // Return the updated unread count
    });
  } catch (err) {
    console.error("❌ Mark as read error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to mark notification as read" 
    });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const notification = await Notification.findOneAndDelete({ 
      _id: id, 
      userId 
    });

    if (!notification) {
      return res.status(404).json({ 
        success: false, 
        message: "Notification not found" 
      });
    }

    // Get updated unread count
    const unreadCount = await Notification.countDocuments({ 
      userId, 
      read: false 
    });

    res.json({ 
      success: true, 
      message: "Notification deleted successfully",
      unreadCount // Return the updated unread count
    });
  } catch (err) {
    console.error("❌ Delete notification error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to delete notification" 
    });
  }
};

export const deleteAllNotifications = async (req, res) => {
  try {
    const userId = req.user.id;

    await Notification.deleteMany({ userId });

    res.json({ 
      success: true, 
      message: "All notifications deleted successfully",
      unreadCount: 0 // Return 0 since all are deleted
    });
  } catch (err) {
    console.error("❌ Delete all notifications error:", err);
    res.status(500).json({ 
      success: false, 
      message: "Failed to delete notifications" 
    });
  }
};
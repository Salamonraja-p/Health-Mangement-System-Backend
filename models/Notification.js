//models/Notification.js
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    message: { type: String },
    type: { type: String, default: "medication" },
    read: { type: Boolean, default: false },
    medication: { type: mongoose.Schema.Types.ObjectId, ref: "Medication" },
    scheduledFor: { type: Date, required: true },
    data: { // ✅ CHANGE THIS FROM String TO Object
      type: mongoose.Schema.Types.Mixed, // Use Mixed type for objects
      default: {}
    }
  },
  { timestamps: true }
);

// Avoid duplicate notifications for same user+med+time
notificationSchema.index({ userId: 1, medication: 1, scheduledFor: 1 }, { unique: true });

export default mongoose.model("Notification", notificationSchema);
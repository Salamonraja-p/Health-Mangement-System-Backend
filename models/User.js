// server/models/User.js - ADD THIS FIELD
import mongoose from "mongoose";
import crypto from "crypto";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["user", "doctor"], default: "user" },
    isVerified: { type: Boolean, default: true },

    // ✅ ADD THIS FIELD - DOCTOR PROFILE REFERENCE
    doctorProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorProfile"
    },

    resetPasswordToken: { type: String },
    resetPasswordExpires: { type: Date },

    pushSubscriptions: [{ type: String, select: false }], // Stores browser push subscriptions

    notificationPreferences: {
      push: { type: Boolean, default: true },    // Allow push notifications
      email: { type: Boolean, default: true },   // Allow email notifications
      sms: { type: Boolean, default: false },    // Not used now
    },

    profileImage: { type: String, default: null },

    lastLogin: { type: Date, default: Date.now },
    loginCount: { type: Number, default: 0 },

    // Unique Permanent QR ID for the user
    qrId: {
      type: String,
      unique: true,
      default: () => crypto.randomBytes(8).toString("hex"),
    },
  },
  { timestamps: true }
);

// Index for fast lookup by qrId
userSchema.index({ qrId: 1 });

// ✅ Helper: Can user receive push notifications?
userSchema.methods.canReceivePushNotifications = function () {
  return this.notificationPreferences?.push && Array.isArray(this.pushSubscriptions) && this.pushSubscriptions.length > 0;
};

// ✅ Helper: Can user receive email notifications?
userSchema.methods.canReceiveEmailNotifications = function () {
  return this.notificationPreferences?.email && !!this.email;
};

export default mongoose.model("User", userSchema);
// models/AccessRequest.js
import mongoose from "mongoose";

const accessRequestSchema = new mongoose.Schema({
  qrId: { type: String, required: true },
  requesterName: { type: String, required: true },
  requesterPhone: { type: String, required: true },
  authorizedEmail: { type: String, required: true },
  status: {
    type: String,
    enum: ["pending", "approved", "expired"],
    default: "pending",
  },
  approvedBy: { type: String },
  approvedAt: { type: Date },
  expiresAt: { type: Date, default: () => new Date(Date.now() + 30 * 60 * 1000) }, // 30 mins
}, { timestamps: true });

export default mongoose.model("AccessRequest", accessRequestSchema);
// server/models/Medication.js
import mongoose from "mongoose";

const medicationSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true,
      index: true 
    },
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    frequency: { 
      type: String, 
      enum: ["Once daily", "Twice daily", "Three times daily", "Weekly", "As needed"],
      default: "Once daily" 
    },
    times: [{ 
      type: String, 
      match: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/ // HH:mm format
    }],
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    notes: { type: String, trim: true },
    active: { type: Boolean, default: true },
    completed: { type: Boolean, default: false }
  },
  { 
    timestamps: true 
  }
);

// Add indexes for better performance
medicationSchema.index({ userId: 1, active: 1 });
medicationSchema.index({ times: 1 });
medicationSchema.index({ startDate: 1, endDate: 1 });
medicationSchema.index({ completed: 1 });

export default mongoose.model("Medication", medicationSchema);
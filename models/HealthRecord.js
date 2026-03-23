// models/HealthRecord.js
import mongoose from "mongoose";

const healthRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    date: { type: Date, default: Date.now },
    type: { 
      type: String, 
      enum: ["general", "lab", "imaging", "prescription", "ocr"], // Added "ocr"
      default: "general" 
    },
    documentType: { 
      type: String, 
      enum: ["prescription", "blood_test", "scan_report", "ecg", "blood_pressure", "general", "unknown"],
      default: "unknown" 
    },
    doctor: { type: String },
    notes: { type: String },
    fileUrl: { type: String },
    ocrData: { // Store OCR extracted data
      extractedText: String,
      medications: [{
        name: String,
        dosage: String,
        frequency: String
      }],
      testResults: [{
        testName: String,
        value: String,
        unit: String,
        normalRange: String
      }],
      doctorInfo: String,
      labInfo: String,
      findings: String,
      interpretation: String,
      readings: String,
      date: Date
    }
  },
  { timestamps: true }
);

// Index for better query performance
healthRecordSchema.index({ userId: 1, date: -1 });
healthRecordSchema.index({ userId: 1, documentType: 1 });

export default mongoose.model("HealthRecord", healthRecordSchema);
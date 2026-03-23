// DoctorSession.js - PERMANENT DATA STORAGE VERSION (NO TTL)
import mongoose from "mongoose";

const doctorSessionSchema = new mongoose.Schema({
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },
  qrCode: {
    type: String,
    required: true,
    unique: true
  },
  startTime: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  },
  endTime: {
    type: Date
  },
  status: {
    type: String,
    enum: ["pending", "active", "expired", "ended"],
    default: "pending"
  },
  purpose: {
    type: String,
    required: true,
    default: "Consultation"
  },
  notes: String,
  
  // PATIENT DATA STORED PERMANENTLY
  patientData: {
    fullName: String,
    email: String,
    phone: String,
    dateOfBirth: Date,
    gender: String,
    bloodGroup: String,
    allergies: [String],
    chronicConditions: [String],
    emergencyContacts: [{
      name: String,
      phone: String,
      relationship: String
    }],
    address: String
  },
  
  // SESSION DATA STORED PERMANENTLY
  diagnosis: {
    type: String,
    default: ""
  },
  symptoms: [String],
  recommendations: [String],
  followUpRequired: {
    type: Boolean,
    default: false
  },
  followUpDate: Date,
  visitType: {
    type: String,
    enum: [ "Consultation","Routine Checkup", "Follow-up", "Emergency", "Vaccination", "Test Results", "Prescription", "Other"],
    default: "Routine Checkup"
  },
  vitalSigns: {
    bloodPressure: String,
    heartRate: Number,
    temperature: Number,
    oxygenSaturation: Number,
    respiratoryRate: Number
  },
  
  accessLogs: [{
    action: String,
    timestamp: Date,
    details: String
  }]
}, { 
  timestamps: true 
});

// ============ IMPORTANT: INDEXES WITHOUT TTL ============

// Regular index for doctorId and status - NO TTL
doctorSessionSchema.index({ doctorId: 1, status: 1 });

// Regular index for qrCode - NO TTL  
doctorSessionSchema.index({ qrCode: 1 });

// Regular index for expiresAt - NO TTL (just for querying)
doctorSessionSchema.index({ expiresAt: 1 });

// Index for patientId to quickly find patient sessions
doctorSessionSchema.index({ patientId: 1 });

// Compound index for active sessions lookup
doctorSessionSchema.index({ doctorId: 1, status: 1, expiresAt: 1 });

// ============ CRITICAL: PREVENT TTL INDEX CREATION ============

// DO NOT CREATE TTL INDEX - This is what was causing data deletion
// Remove any code that looks like this:
// doctorSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// doctorSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 900 });

export default mongoose.model("DoctorSession", doctorSessionSchema);